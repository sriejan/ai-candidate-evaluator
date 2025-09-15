# Talent-X — CV + Interview + SOW with Benchmarking

Full‑stack demo app that evaluates candidates from real inputs:

- Upload CV (PDF/DOCX), interview video, and scope‑of‑work text/file
- Transcribe videos via AssemblyAI
- Evaluate skills and job fit via Gemini
- Benchmark a candidate and compare others against it with charts

Important: This demo hardcodes API keys in server code (as requested). Replace placeholders with your real keys before running.

## Structure

- `server/` — Express backend, SQLite via better‑sqlite3, file uploads, AI integrations
- `client/` — React + Vite + MUI + Chart.js frontend

## Quick Start

1) API keys are already hardcoded (Gemini, AssemblyAI) per your request.

2) Install deps and run (two terminals):

```bash
cd server && npm install && npm run dev
# in another terminal
cd client && npm install && npm run dev
```

3) Open the client URL shown by Vite (usually http://localhost:5173). The server runs on http://localhost:5050.

## Notes

- No auth; keys are hardcoded for demo.
- Real data only: analyses use Gemini and AssemblyAI; no mock data.
- Files are stored under `server/uploads/` and a SQLite DB at `server/data/app.db`.
