# CRYOVANTA AI — Polar Intelligence Systems

**Tagline:** *Navigate Beyond the Frozen Frontier.*  
**Subtitle:** AI-Powered Antarctic Navigation, Ice Forecasting and Maritime Risk Intelligence  
**Project Identifier:** Independent Project 04 (Research & Hackathon Decision-Support Prototype)

---

> ### Research & Decision-Support Disclaimer
> **CRYOVANTA AI** is an independent scientific research and hackathon decision-support prototype addressing Antarctic expedition planning and maritime situational awareness.  
> It does **NOT** imply government approval or regulatory certification, and it must **NOT** replace certified ECDIS systems, qualified ice navigators, or vessel master authorization.

---

## 1. Problem Statement & Scientific Motivation

Antarctic expedition passages (such as supply corridors to India's **Maitri** `-70.767°S, 11.731°E` and **Bharati** `-69.407°S, 76.195°E` research stations) traverse rapidly shifting Marginal Ice Zones (MIZ), katabatic wind corridors, and drifting tabular icebergs. **CRYOVANTA AI** integrates cryospheric ML forecasting, physics-informed drift kinematics, IMO POLARIS risk indexing, Lindqvist (1989) hull resistance modeling, and a 3D WebGL Antarctic Digital Twin into a single light-themed scientific command platform.

---

## 2. Core Features & 20 Modules

1. **Cinematic 3D Polar Landing Page** — Three.js Antarctic ocean, floating ice floes, procedural polar research vessel, polar sunlight, and orbiting observation satellite.
2. **Mission Control Dashboard** — Glacier-light command center with collapsible 20-module sidebar, 10 dynamic KPI cards, timeline scrubber, and synchronized bottom charts.
3. **Interactive 3D Antarctic Digital Twin** — Rotatable Three.js Earth globe focused on Antarctica with coastline & ice shelves, lat/lon graticule, sea-ice grid, animated wind/ocean vectors, 3D icebergs, Maitri/Bharati & international stations, moving 3D vessel, and automatic **2D Leaflet Fallback**.
4. **Intelligent Route Planner** — 4D Time-Dependent A* over WGS84 geodesics with Antarctic land/ice-shelf masks, antimeridian support, Pareto frontier chart, `NO FEASIBLE ROUTE` guardrails, and prototype RTZ/GPX export.
5. **Sea-Ice Concentration Forecasting** — Multi-model comparison (`GradientBoostingRegressor`, `RandomForestRegressor`, `Ridge` Linear AR, `Persistence`, `Climatology`) across `24h`, `48h`, `72h`, and `168h` leads with RMSE uncertainty bounds.
6. **Iceberg Tracking Intelligence** — Dedicated 3D Iceberg Structure Inspector (with conceptual underwater draft notice), 72h drift kinematics (`-22°` Coriolis deflection), 150-run Monte Carlo 50%/90% corridors, and CSV/GeoJSON ingestion.
7. **Weather & Ocean Monitoring** — Surface wind, air temp, SST, wave height, visibility, and ocean current grids with explicit data mode badges (`DEMO` / `CACHED` / `LIVE`).
8. **Vessel Digital Twin** — Interactive 360° Three.js polar vessel (`RV Bharati Explorer`, PC4) prominently labeled `SIMULATED VESSEL TELEMETRY`.
9. **Risk & POLARIS Analysis** — 5-pillar environmental MCDA risk engine + interactive IMO MSC.1/Circ.1519 POLARIS RIO calculator.
10. **CRYOVANTA COPILOT** — Grounded AI assistant (drawer & full workspace) distinguishing Observed Facts, Model Predictions, Simulated Data, Assumptions, Missing Info, and Citations.
11. **Mission Scenario Simulator** — Counterfactual What-If laboratory with 6 polar presets and synchronized 3D timeline controls.
12. **Satellite Data Explorer** — NSIDC, Copernicus Sentinel-1/CMEMS, ECMWF ERA5, and US NIC/BYU metadata explorer.
13. **Historical Analytics** — Waypoint risk profiles and Lindqvist fuel burn charts.
14. **Model Evaluation Laboratory** — Honest chronological split evaluation (`MAE`, `RMSE`, `Bias`, `IIEE`, inference latency, sample size).
15. **Smart Alert & Incident Center** — 4-tier advisories (`Informational`, `Advisory`, `Elevated`, `Critical`) with search, filter, human review guidance, and acknowledgment.
16. **Research Report Generator** — Downloadable PDF report (with CRYOVANTA emblem, routes, risk, limitations, disclaimer), CSV, JSON, GPX, and RTZ exports.
17. **Scientific Methodology** — Mathematical formulations and references.
18. **Data Sources Matrix** — Access methods, licensing, cadence, and credential requirements.
19. **Interactive API Explorer** — Live FastAPI REST client for 20+ endpoints.
20. **System Settings & Offline Expedition Mode** — Service Worker shell (`/sw.js`), `localStorage` observation cache with timestamps, Performance Mode, and explicit Data Mode controls.

---

## 3. Architecture Overview

```mermaid
flowchart TB
    UI["React + TypeScript + Vite + Tailwind v4 + Three.js + Leaflet + Chart.js (public/)"]
    API["FastAPI Backend (api/index.py -> app/main.py)"]
    ML["Sea-Ice ML + Monte Carlo Drift + 4D A* + POLARIS + Lindqvist + Grounded Copilot"]
    UI <-->|REST / JSON / PDF / CSV / RTZ / GPX| API
    API --> ML
```

Additional documentation:
- [Architecture Specification](docs/architecture.md)
- [AI/ML Methodology](docs/ai-models.md)
- [Data Sources & Provenance](docs/data-sources.md)
- [REST API Reference](docs/api-reference.md)
- [Deployment Guide](docs/deployment.md)
- [Testing & Verification](docs/testing.md)
- [User Guide](docs/user-guide.md)

---

## 4. Measured Chronological Sea-Ice Benchmarks (`DEMO` Sequence)

All metrics below are directly measured on a chronological split (Days 1–15 train, Days 16–26 held-out future validation; `app/ml/sea_ice_model.py`):

| Lead | Model | MAE (%) | RMSE (%) | IIEE (km²) | Latency (ms) | Val N |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **24h** | Persistence Baseline | 0.878 | 1.103 | 3,125 | 0.003 | 240 |
| **24h** | LinearAR-Ridge-v2.0 | 0.879 | 1.086 | 2,500 | 0.145 | 240 |
| **24h** | GradientBoosting-SeaIce-v2.0 | 1.373 | 1.819 | 1,875 | 0.474 | 240 |
| **24h** | RandomForest-SeaIce-v2.0 | 1.610 | 2.098 | 1,875 | 2.612 | 240 |
| **24h** | Climatology Baseline | 28.841 | 32.217 | 21,875 | 0.001 | 240 |
| **48h** | LinearAR-Ridge-v2.0 | 1.306 | 1.628 | 3,125 | 0.136 | 216 |
| **48h** | Persistence Baseline | 1.310 | 1.610 | 3,125 | 0.003 | 216 |
| **48h** | GradientBoosting-SeaIce-v2.0 | 1.708 | 2.203 | 3,125 | 0.433 | 216 |
| **72h** | Persistence Baseline | 1.715 | 2.052 | 3,125 | 0.003 | 192 |
| **72h** | LinearAR-Ridge-v2.0 | 1.801 | 2.207 | 3,125 | 0.154 | 192 |
| **72h** | GradientBoosting-SeaIce-v2.0 | 2.122 | 2.677 | 3,125 | 0.483 | 192 |

*Note:* These benchmarks evaluate a deterministic synthetic physical sequence in `DEMO` mode; real operational validation requires live historical satellite records.

---

## 5. Local Development & Deployment

### Backend & Local API
```bash
python -m venv .venv
# Windows: .venv\Scripts\activate | Linux/macOS: source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn api.index:app --reload --port 8000
```

### Frontend (Vite + React + TypeScript)
```bash
cd frontend
npm install
npm run dev     # http://localhost:5173 (proxies /api to :8000)
npm run build   # outputs production assets into ../public
```

### Streamlit Dashboard
```bash
streamlit run streamlit_app.py
```

### Environment Variables
See [.env.example](.env.example) (placeholders only). Defaults to `DATA_MODE=demo` and `VERCEL_ENVIRONMENT=true` on Vercel with zero required secrets.

---

## 6. Verification & Test Results

- **Python Test Suite (`pytest -v`)**: **55 passed, 0 failed** across AI grounding (20-question suite + disclaimer), API contracts, CRYOVANTA upgrades, edge cases, fuel physics, iceberg drift, Monte Carlo, POLARIS, risk engine, routing optimizer, sea-ice ML, and simulation.
- **Frontend Build (`tsc && vite build`)**: **0 TypeScript errors**, production bundle emitted cleanly to `public/` (`6.93s`–`8.75s`).
- **Playwright Browser Verification (Headless Chrome)**: All E2E checks passed (`Landing Page`, `Mission Control`, `Guided Demo`, `3D <-> 2D Switch`, `Route Planner & NO FEASIBLE ROUTE`, `Sea-Ice & Iceberg Monte Carlo`, `Vessel Digital Twin`, `Scenario Simulator`, `CRYOVANTA COPILOT`, `Model Lab`, `Alerts`, `Reports`, responsive viewports `360px`–`1920px` with zero horizontal overflow, mobile drawer, offline mode, **0 console errors, 0 page errors**).

---

## 7. Research Limitations

- Default telemetry, sea-ice grids, and vessel locations (`RV Bharati Explorer`) are deterministic `DEMO` datasets unless external provider credentials are configured.
- Underwater iceberg keel visualizations are conceptual hydrostatic estimates, not sonar measurements.
- Lindqvist (1989) assumes uniform level ice thickness and empirical hull-ice friction (`0.15`).
