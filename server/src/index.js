import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';

import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import { db } from './lib/db.js';
import candidatesRouter from './routes/candidates.js';
import compareRouter from './routes/compare.js';

const app = express();
const PORT = process.env.PORT || 5050;

// Basic CORS for Vite dev server
app.use(cors({ origin: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Ensure data and upload directories exist
const dataDir = path.join(__dirname, '..', 'data');
const uploadsDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

// Initialize DB (creates tables if needed)
db.init();

// Routers
app.use('/api', candidatesRouter);
app.use('/api', compareRouter);

// Static serve uploaded files (optional for debugging)
app.use('/uploads', express.static(uploadsDir));

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
