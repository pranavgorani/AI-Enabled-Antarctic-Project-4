# CRYOVANTA AI — Deployment Guide

## 1. Local Development

### Backend (FastAPI + Python 3.12)
```bash
python -m venv .venv
# Windows: .venv\Scripts\activate | Linux/macOS: source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn api.index:app --reload --port 8000
```

### Frontend (React + TypeScript + Vite)
```bash
cd frontend
npm install
npm run dev       # Vite dev server on :5173 (proxies /api to :8000)
npm run build     # Type-checks and outputs production bundle directly into ../public
```

### Local Streamlit Dashboard
```bash
streamlit run streamlit_app.py
```

## 2. Vercel Serverless Deployment

`vercel.json` is preconfigured for zero-config deployment:
- `public/` serves the built React/Vite frontend (`index.html`, `/assets/*`, `favicon.svg`, `manifest.json`, `sw.js`).
- `/api/(.*)` rewrites to `/api/index.py` (FastAPI Python runtime).
- `/dashboard` rewrites to `/index.html`.
- Default environment variables:
  - `VERCEL_ENVIRONMENT=true`
  - `DATA_MODE=demo`
- Optional external credentials (never commit secrets): `CDS_API_KEY`, `COPERNICUS_MARINE_USERNAME`, `COPERNICUS_MARINE_PASSWORD`, `NASA_EARTHDATA_TOKEN`, `OPENWEATHER_API_KEY`, `AI_API_KEY`, `DATABASE_URL`.

## 3. Docker Compose
```bash
docker-compose up --build
```
Exposes FastAPI on port `8000` and Streamlit on port `8501`.
