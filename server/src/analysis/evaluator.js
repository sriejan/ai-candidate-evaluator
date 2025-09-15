import { evaluateCandidate } from '../ai/gemini.js';

export async function evaluateAll({ candidate, texts }) {
  const cvSection = texts.cv ? `--- CV ---\n${truncate(texts.cv, 12000)}` : '';
  const sowSection = texts.sow ? `--- SOW ---\n${truncate(texts.sow, 12000)}` : '';
  const interviewSection = texts.transcript ? `--- INTERVIEW TRANSCRIPT ---\n${truncate(texts.transcript, 12000)}` : '';
  const sourcesText = [interviewSection, cvSection, sowSection].filter(Boolean).join('\n\n');

  const jobContext = texts.sow || candidate.role || '';
  const json = await evaluateCandidate({
    candidateName: candidate.name,
    role: candidate.role,
    jobContext,
    sourcesText,
  });
  return json;
}

function truncate(s, max) {
  if (!s) return '';
  return s.length > max ? s.slice(0, max) : s;
}
