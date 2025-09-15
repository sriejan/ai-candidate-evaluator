import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const uploadsRoot = path.join(__dirname, '..', '..', 'uploads');

export function ensureCandidateDir(candidateId) {
  const dir = path.join(uploadsRoot, candidateId);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function saveUploadedFile(candidateId, file, kind) {
  const dir = ensureCandidateDir(candidateId);
  const ext = path.extname(file.originalname || '');
  const fname = `${kind}-${Date.now()}-${uuidv4()}${ext}`;
  const destPath = path.join(dir, fname);
  fs.renameSync(file.path, destPath);
  return destPath;
}

