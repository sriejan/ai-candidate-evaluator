import fs from 'fs';
import axios from 'axios';

// Hardcoded API key (replace with your real key)
const ASSEMBLYAI_API_KEY = process.env.ASSEMBLYAI_API_KEY;

const AAI = axios.create({
  baseURL: 'https://api.assemblyai.com/v2',
  headers: {
    authorization: ASSEMBLYAI_API_KEY,
  },
});

export async function uploadFile(filePath) {
  if (!ASSEMBLYAI_API_KEY || ASSEMBLYAI_API_KEY.includes('YOUR_')) {
    console.warn('[AssemblyAI] Missing or placeholder API key. Update server/src/ai/assemblyai.js');
  }
  const data = fs.readFileSync(filePath);
  const resp = await AAI.post('/upload', data, {
    headers: { 'content-type': 'application/octet-stream' },
    maxBodyLength: Infinity,
  });
  return resp.data.upload_url;
}

export async function startTranscript(uploadUrl) {
  const resp = await AAI.post('/transcript', {
    audio_url: uploadUrl,
    speaker_labels: true,
    auto_chapters: true,
  });
  return resp.data.id;
}

export async function getTranscript(id) {
  const resp = await AAI.get(`/transcript/${id}`);
  return resp.data;
}

export async function waitForTranscript(id, opts = {}) {
  const { timeoutMs = 6 * 60_000, pollMs = 5_000 } = opts;
  const start = Date.now();
  while (true) {
    const data = await getTranscript(id);
    if (data.status === 'completed') return data;
    if (data.status === 'error') throw new Error(data.error || 'AssemblyAI transcription failed');
    if (Date.now() - start > timeoutMs) throw new Error('Transcription timed out');
    await new Promise(r => setTimeout(r, pollMs));
  }
}

