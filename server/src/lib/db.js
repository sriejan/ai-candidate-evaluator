import path from 'path';
import { fileURLToPath } from 'url';
import Database from 'better-sqlite3';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.join(__dirname, '..', '..', 'data', 'app.db');

let instance;

function getDB() {
  if (!instance) {
    instance = new Database(dbPath);
    instance.pragma('journal_mode = WAL');
  }
  return instance;
}

function init() {
  const db = getDB();
  db.exec(`
    CREATE TABLE IF NOT EXISTS candidates (
      id TEXT PRIMARY KEY,
      name TEXT,
      role TEXT,
      notes TEXT,
      createdAt INTEGER,
      updatedAt INTEGER,
      isBenchmark INTEGER DEFAULT 0,
      status TEXT DEFAULT 'ready'
    );
    CREATE TABLE IF NOT EXISTS assets (
      id TEXT PRIMARY KEY,
      candidateId TEXT,
      kind TEXT,
      path TEXT,
      originalName TEXT,
      mimeType TEXT,
      size INTEGER,
      FOREIGN KEY(candidateId) REFERENCES candidates(id)
    );
    CREATE TABLE IF NOT EXISTS analyses (
      id TEXT PRIMARY KEY,
      candidateId TEXT,
      kind TEXT,
      status TEXT,
      content TEXT,
      meta TEXT,
      createdAt INTEGER,
      updatedAt INTEGER,
      FOREIGN KEY(candidateId) REFERENCES candidates(id)
    );
    CREATE TABLE IF NOT EXISTS evaluations (
      candidateId TEXT PRIMARY KEY,
      json TEXT,
      createdAt INTEGER,
      updatedAt INTEGER,
      FOREIGN KEY(candidateId) REFERENCES candidates(id)
    );
  `);
}

export const db = {
  init,
  get: getDB,
};

