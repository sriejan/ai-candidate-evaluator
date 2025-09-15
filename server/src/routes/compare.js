import express from 'express';
import { db } from '../lib/db.js';
import { compareNarrative, compareInsights } from '../ai/gemini.js';

const router = express.Router();

router.post('/compare', async (req, res) => {
  const { candidateIds = [], benchmarkId } = req.body || {};
  if (!candidateIds.length) return res.status(400).json({ error: 'candidateIds required' });

  const d = db.get();
  const getEv = (id) => {
    const row = d.prepare('SELECT c.name, e.json FROM evaluations e JOIN candidates c ON c.id = e.candidateId WHERE e.candidateId = ?').get(id);
    if (!row) return null;
    const json = JSON.parse(row.json);
    const scores = flattenScores(json);
    return { id, name: row.name, scores };
  };

  const items = candidateIds.map(getEv).filter(Boolean);
  if (!items.length) return res.status(400).json({ error: 'no evaluated candidates' });

  let benchmark = benchmarkId ? getEv(benchmarkId) : null;
  if (!benchmark) {
    // fallback to first benchmark in DB or the first of list
    const bm = d.prepare('SELECT id FROM candidates WHERE isBenchmark = 1 LIMIT 1').get();
    benchmark = bm ? getEv(bm.id) : items[0];
  }

  const allKeys = new Set();
  for (const it of items) Object.keys(it.scores || {}).forEach(k => allKeys.add(k));
  const keys = Array.from(allKeys);

  const bmVec = keys.map(k => toNum(benchmark.scores[k]));
  const comps = items.map(it => {
    const v = keys.map(k => toNum(it.scores[k]));
    const similarity = cosine(bmVec, v);
    const diff = Object.fromEntries(keys.map((k,i) => [k, v[i] - bmVec[i]]));
    const holistic = toNum(it.scores['cross.holisticCandidateScore']);
    return { id: it.id, name: it.name, similarity, diff, vector: v, holistic };
  });

  // Category aggregates
  const categories = Array.from(new Set(keys.map(k => (k.includes('.') ? k.split('.')[0] : 'other'))));
  const avgFor = (scores, prefix) => {
    const kv = Object.entries(scores).filter(([k]) => k.startsWith(prefix + '.')).map(([,v]) => toNum(v));
    if (!kv.length) return 0; return kv.reduce((a,b)=>a+b,0)/kv.length;
  };
  const benchmarkCat = Object.fromEntries(categories.map(c => [c, avgFor(benchmark.scores, c)]));
  const itemsCat = items.map(it => {
    const avg = Object.fromEntries(categories.map(c => [c, avgFor(it.scores, c)]));
    const delta = Object.fromEntries(categories.map(c => [c, toNum(avg[c]) - toNum(benchmarkCat[c]) ]));
    const holistic = toNum(it.scores['cross.holisticCandidateScore']);
    return { id: it.id, name: it.name, avg, delta, holistic };
  });

  // Ranking by combined similarity and holistic score
  const ranking = [...itemsCat].map(it => ({
    id: it.id,
    name: it.name,
    similarity: comps.find(c => c.id === it.id)?.similarity || 0,
    holistic: it.holistic,
  })).map(r => ({ ...r, score: 0.6 * r.similarity + 0.4 * (r.holistic / 100) }))
    .sort((a,b)=>b.score - a.score);

  const narrative = await compareNarrative({ benchmarkName: benchmark.name, comparisons: comps });
  const insightsPayload = {
    benchmark: { id: benchmark.id, name: benchmark.name, categoryAvg: benchmarkCat },
    categories,
    items: itemsCat.map(it => ({ id: it.id, name: it.name, avg: it.avg, delta: it.delta, holistic: it.holistic, similarity: ranking.find(r=>r.id===it.id)?.similarity || 0, topNeg: topNeg(it.id) }))
  };
  let insights = null;
  try {
    insights = await compareInsights(insightsPayload);
  } catch (e) {
    insights = null;
  }

  res.json({
    keys,
    benchmark: { id: benchmark.id, name: benchmark.name },
    comparisons: comps,
    narrative,
    categories,
    category: { benchmark: benchmarkCat, items: itemsCat },
    ranking,
    insights,
  });

  function topNeg(id) {
    const comp = comps.find(c => c.id === id);
    if (!comp) return [];
    return Object.entries(comp.diff).sort((a,b)=>a[1]-b[1]).slice(0,5);
  }
});

function toNum(x) {
  const n = Number(x);
  return Number.isFinite(n) ? n : 0;
}

function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (!na || !nb) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export default router;

function flattenScores(e) {
  const out = {};
  if (!e) return out;
  const add = (prefix, obj) => {
    if (!obj) return;
    for (const [k,v] of Object.entries(obj)) out[`${prefix}.${k}`] = toNum(v);
  };
  add('interview', e.interview || {});
  add('cv', e.cv || {});
  add('sow', e.sow || {});
  add('cross', e.cross || {});
  return out;
}

// On-demand insights for what-if weighting
router.post('/compare/insights', async (req, res) => {
  const { payload, weights } = req.body || {};
  try {
    const norm = normalizeWeights(weights || {});
    if (payload?.items && payload?.categories && payload?.benchmark) {
      const items = payload.items.map(it => ({ ...it }));
      for (const it of items) {
        let catScore = 0;
        for (const c of payload.categories) {
          const v = Number(it.avg?.[c] ?? 0);
          const b = Number(payload.benchmark.categoryAvg?.[c] ?? 0);
          const normCat = b ? (v / b) : (v / 100);
          catScore += (norm[c] || 0) * normCat;
        }
        const sim = Number(it.similarity || 0);
        const hol = Number(it.holistic || 0) / 100;
        it.score = (norm.similarity || 0) * sim + (norm.holistic || 0) * hol + catScore;
      }
      items.sort((a,b)=>b.score - a.score);
      payload.ranking = items.map(it => ({ id: it.id, name: it.name, similarity: it.similarity || 0, holistic: it.holistic || 0, score: it.score }));
    }
    const insights = await compareInsights(payload);
    res.json({ insights, ranking: payload?.ranking });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

function normalizeWeights(w){
  const keys = Object.keys(w||{});
  const sum = keys.reduce((a,k)=>a + (Number(w[k])||0), 0);
  if (!sum) return w || {};
  const out = {}; keys.forEach(k => out[k] = (Number(w[k])||0)/sum); return out;
}
