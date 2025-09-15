import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { fileURLToPath } from 'url';

import { db } from '../lib/db.js';
import { ensureCandidateDir, saveUploadedFile } from '../lib/files.js';
import { extractTextFromFile } from '../lib/parse.js';
import { uploadFile, startTranscript, waitForTranscript } from '../ai/assemblyai.js';
import { evaluateAll } from '../analysis/evaluator.js';

const router = express.Router();

// temp upload dir (inside server/tmp)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const tmpDir = path.join(__dirname, '..', '..', 'tmp');
if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });

// Configure multer v2 with diskStorage
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, tmpDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '');
    const base = path.basename(file.originalname || 'upload', ext).replace(/[^a-zA-Z0-9-_\.]+/g, '_');
    cb(null, `${Date.now()}-${uuidv4()}-${base}${ext}`);
  }
});
const upload = multer({ storage, limits: { fileSize: 1024 * 1024 * 1024 } }); // up to 1GB

router.get('/candidates', (req, res) => {
  const d = db.get();
  const rows = d.prepare(`
    SELECT c.*, e.json as evaluation
    FROM candidates c
    LEFT JOIN evaluations e ON e.candidateId = c.id
    ORDER BY c.createdAt DESC
  `).all();
  const data = rows.map(r => ({
    id: r.id,
    name: r.name,
    role: r.role,
    notes: r.notes,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    isBenchmark: !!r.isBenchmark,
    status: r.status,
    evaluation: r.evaluation ? JSON.parse(r.evaluation) : null,
  }));
  res.json(data);
});

router.get('/candidates/:id', (req, res) => {
  const { id } = req.params;
  const d = db.get();
  const c = d.prepare('SELECT * FROM candidates WHERE id = ?').get(id);
  if (!c) return res.status(404).json({ error: 'Not found' });
  const assets = d.prepare('SELECT * FROM assets WHERE candidateId = ?').all(id);
  const uploadsRoot = path.join(__dirname, '..', '..', 'uploads');
  const assetsWithUrl = assets.map(a => ({
    ...a,
    url: a.path && a.path.startsWith(uploadsRoot)
      ? '/uploads/' + path.relative(uploadsRoot, a.path).split(path.sep).join('/')
      : null
  }));
  const analyses = d.prepare('SELECT * FROM analyses WHERE candidateId = ?').all(id);
  const ev = d.prepare('SELECT json FROM evaluations WHERE candidateId = ?').get(id);
  res.json({
    candidate: { ...c, isBenchmark: !!c.isBenchmark },
    assets: assetsWithUrl,
    analyses,
    evaluation: ev?.json ? JSON.parse(ev.json) : null,
  });
});

router.post('/candidates', upload.fields([
  { name: 'cv', maxCount: 1 },
  { name: 'video', maxCount: 1 },
  { name: 'sow', maxCount: 1 },
]), async (req, res) => {
  const d = db.get();
  const id = uuidv4();
  const now = Date.now();
  const name = req.body.name || 'Unnamed';
  const role = req.body.role || '';
  const notes = req.body.notes || '';

  d.prepare('INSERT INTO candidates (id, name, role, notes, createdAt, updatedAt, status) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(id, name, role, notes, now, now, 'processing');

  ensureCandidateDir(id);

  const files = req.files || {};
  const saved = [];
  const texts = {}; // { cv, sow, transcript }

  // CV
  if (files.cv?.[0]) {
    const f = files.cv[0];
    const dest = saveUploadedFile(id, f, 'cv');
    d.prepare('INSERT INTO assets (id, candidateId, kind, path, originalName, mimeType, size) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uuidv4(), id, 'cv', dest, f.originalname, f.mimetype, f.size);
    saved.push(dest);
    const text = await extractTextFromFile(dest, f.mimetype, f.originalname);
    texts.cv = text;
    d.prepare('INSERT INTO analyses (id, candidateId, kind, status, content, meta, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(uuidv4(), id, 'cv', 'completed', text, null, now, now);
  }

  // SOW
  if (files.sow?.[0]) {
    const f = files.sow[0];
    const dest = saveUploadedFile(id, f, 'sow');
    d.prepare('INSERT INTO assets (id, candidateId, kind, path, originalName, mimeType, size) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uuidv4(), id, 'sow', dest, f.originalname, f.mimetype, f.size);
    saved.push(dest);
    const text = await extractTextFromFile(dest, f.mimetype, f.originalname);
    texts.sow = text;
    d.prepare('INSERT INTO analyses (id, candidateId, kind, status, content, meta, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(uuidv4(), id, 'sow', 'completed', text, null, now, now);
  } else if (req.body.sowText) {
    const text = String(req.body.sowText);
    texts.sow = text;
    d.prepare('INSERT INTO analyses (id, candidateId, kind, status, content, meta, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(uuidv4(), id, 'sow', 'completed', text, null, now, now);
  }

  // Video (async transcription)
  let transcriptText = '';
  if (files.video?.[0]) {
    const f = files.video[0];
    const dest = saveUploadedFile(id, f, 'video');
    d.prepare('INSERT INTO assets (id, candidateId, kind, path, originalName, mimeType, size) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uuidv4(), id, 'video', dest, f.originalname, f.mimetype, f.size);
    saved.push(dest);

    const recId = uuidv4();
    d.prepare('INSERT INTO analyses (id, candidateId, kind, status, content, meta, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(recId, id, 'transcript', 'processing', '', null, now, now);

    // Kick off transcription in background
    ;(async () => {
      try {
        const uploadUrl = await uploadFile(dest);
        const tId = await startTranscript(uploadUrl);
        const data = await waitForTranscript(tId, { timeoutMs: 15 * 60_000, pollMs: 7_000 });
        const text = data.text || '';
        const updNow = Date.now();
        d.prepare('UPDATE analyses SET status = ?, content = ?, meta = ?, updatedAt = ? WHERE id = ?')
          .run('completed', text, JSON.stringify({ transcriptId: tId }), updNow, recId);

        // Attempt combined evaluation update when transcript arrives
        await recomputeEvaluation({ d, id, name, role });
      } catch (e) {
        const updNow = Date.now();
        d.prepare('UPDATE analyses SET status = ?, content = ?, meta = ?, updatedAt = ? WHERE id = ?')
          .run('error', '', JSON.stringify({ error: String(e) }), updNow, recId);
        // keep evaluation best-effort
      }
    })();
  }

  // First-pass evaluation with available sources
  await recomputeEvaluation({ d, id, name, role });

  d.prepare('UPDATE candidates SET status = ?, updatedAt = ? WHERE id = ?')
    .run('ready', Date.now(), id);

  const ev = d.prepare('SELECT json FROM evaluations WHERE candidateId = ?').get(id);
  res.json({ id, name, role, notes, evaluation: ev?.json ? JSON.parse(ev.json) : null });
});

router.put('/candidates/:id/benchmark', (req, res) => {
  const { id } = req.params;
  const { isBenchmark } = req.body || {};
  const d = db.get();
  const now = Date.now();
  if (isBenchmark) {
    // ensure single benchmark at a time
    d.prepare('UPDATE candidates SET isBenchmark = 0, updatedAt = ? WHERE isBenchmark = 1').run(now);
    d.prepare('UPDATE candidates SET isBenchmark = 1, updatedAt = ? WHERE id = ?').run(now, id);
  } else {
    d.prepare('UPDATE candidates SET isBenchmark = 0, updatedAt = ? WHERE id = ?').run(now, id);
  }
  const c = d.prepare('SELECT * FROM candidates WHERE id = ?').get(id);
  res.json({ ...c, isBenchmark: !!c.isBenchmark });
});

async function recomputeEvaluation({ d, id, name, role }) {
  const rows = d.prepare('SELECT * FROM analyses WHERE candidateId = ?').all(id);
  const texts = {};
  for (const r of rows) {
    if (r.kind === 'cv' && r.status === 'completed') texts.cv = r.content;
    if (r.kind === 'sow' && r.status === 'completed') texts.sow = r.content;
    if (r.kind === 'transcript' && r.status === 'completed') texts.transcript = r.content;
  }
  if (!texts.cv && !texts.sow && !texts.transcript) return; // nothing to evaluate yet

  const evaluation = await evaluateAll({ candidate: { id, name, role }, texts });
  const now = Date.now();
  const existed = d.prepare('SELECT candidateId FROM evaluations WHERE candidateId = ?').get(id);
  if (existed) {
    d.prepare('UPDATE evaluations SET json = ?, updatedAt = ? WHERE candidateId = ?')
      .run(JSON.stringify(evaluation), now, id);
  } else {
    d.prepare('INSERT INTO evaluations (candidateId, json, createdAt, updatedAt) VALUES (?, ?, ?, ?)')
      .run(id, JSON.stringify(evaluation), now, now);
  }
}

export default router;

// Re-evaluate (optionally re-transcribe) a candidate
router.post('/candidates/:id/reevaluate', async (req, res) => {
  const { id } = req.params;
  const { retranscribe } = req.body || {};
  const d = db.get();
  const c = d.prepare('SELECT * FROM candidates WHERE id = ?').get(id);
  if (!c) return res.status(404).json({ error: 'Not found' });

  d.prepare('UPDATE candidates SET status = ?, updatedAt = ? WHERE id = ?')
    .run('processing', Date.now(), id);

  if (retranscribe) {
    const v = d.prepare('SELECT * FROM assets WHERE candidateId = ? AND kind = ? ORDER BY rowid DESC LIMIT 1').get(id, 'video');
    if (v?.path && fs.existsSync(v.path)) {
      const recId = uuidv4();
      const now = Date.now();
      d.prepare('INSERT INTO analyses (id, candidateId, kind, status, content, meta, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(recId, id, 'transcript', 'processing', '', null, now, now);
      (async () => {
        try {
          const uploadUrl = await uploadFile(v.path);
          const tId = await startTranscript(uploadUrl);
          const data = await waitForTranscript(tId, { timeoutMs: 15 * 60_000, pollMs: 7_000 });
          const text = data.text || '';
          const updNow = Date.now();
          d.prepare('UPDATE analyses SET status = ?, content = ?, meta = ?, updatedAt = ? WHERE id = ?')
            .run('completed', text, JSON.stringify({ transcriptId: data.id || tId }), updNow, recId);
          await recomputeEvaluation({ d, id, name: c.name, role: c.role });
        } catch (e) {
          const updNow = Date.now();
          d.prepare('UPDATE analyses SET status = ?, content = ?, meta = ?, updatedAt = ? WHERE id = ?')
            .run('error', '', JSON.stringify({ error: String(e) }), updNow, recId);
        }
      })();
    }
  }

  await recomputeEvaluation({ d, id, name: c.name, role: c.role });
  d.prepare('UPDATE candidates SET status = ?, updatedAt = ? WHERE id = ?')
    .run('ready', Date.now(), id);
  const ev = d.prepare('SELECT json FROM evaluations WHERE candidateId = ?').get(id);
  res.json({ id, evaluation: ev?.json ? JSON.parse(ev.json) : null, queuedTranscription: !!retranscribe });
});

// Delete a candidate and all associated data/files
router.delete('/candidates/:id', (req, res) => {
  const { id } = req.params;
  const d = db.get();
  const candidate = d.prepare('SELECT * FROM candidates WHERE id = ?').get(id);
  if (!candidate) return res.status(404).json({ error: 'Not found' });
  const dir = path.join(__dirname, '..', '..', 'uploads', id);
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  d.prepare('DELETE FROM evaluations WHERE candidateId = ?').run(id);
  d.prepare('DELETE FROM analyses WHERE candidateId = ?').run(id);
  d.prepare('DELETE FROM assets WHERE candidateId = ?').run(id);
  d.prepare('DELETE FROM candidates WHERE id = ?').run(id);
  res.json({ ok: true });
});
