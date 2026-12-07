# CRYOVANTA AI — REST API Reference

Base URL (Local): `http://localhost:8000`  
Interactive OpenAPI Docs: `/docs`

## System & Provenance
- `GET /` — Serves web application (`Accept: text/html`) or system metadata (`Accept: application/json`)
- `GET /dashboard` — Serves the CRYOVANTA AI web interface
- `GET /api/health` — Health probe (`status`, `brand`, `service`, `version`, `mode`, `environment`)
- `GET /api/status` — Detailed runtime, database, ML, and credential status
- `GET /api/ready` — Readiness probe across providers and ML engines
- `GET /api/data-mode` / `POST /api/data-mode` — Explicit `DEMO` / `CACHED` / `LIVE` mode inspection & switching (never mislabels demo/cached as LIVE)
- `GET /api/data-sources` — Scientific dataset provenance catalog
- `GET /api/model-metrics` — Chronological ML baseline metrics (`MAE`, `RMSE`, `Bias`, `IIEE`, `inference_latency_ms`, `validation_samples`) & iceberg backtest metadata

## Environmental & Cryospheric Data
- `GET /api/sea-ice/current` — Current sea-ice concentration grid
- `GET /api/sea-ice/forecast?lead_hours=24&model_type=gradient_boosting` — Sea-ice forecast (`lead_hours` in `[24, 48, 72, 168]`; `model_type` in `[gradient_boosting, random_forest, linear_ar, persistence, climatology]`)
- `GET /api/icebergs` — Active tracked icebergs ranked by hazard score
- `GET /api/icebergs/{iceberg_id}` — Single iceberg observation
- `GET /api/icebergs/{iceberg_id}/trajectory` — 6h–72h physics-informed trajectory + uncertainty corridors
- `GET /api/icebergs/monte-carlo/{iceberg_id}?num_simulations=100&hours=72` — 50% and 90% Monte Carlo probability corridors
- `POST /api/icebergs/upload` — Ingest GeoJSON, CSV text, or JSON iceberg observations
- `GET /api/weather` — Weather grid or point observation (`?lat=...&lon=...`)
- `GET /api/ocean` — Ocean current & SST grid or point observation (`?lat=...&lon=...`)
- `GET /api/stations` — Validated Antarctic research stations (including Maitri & Bharati)
- `GET /api/vessel` — Simulated vessel digital twin telemetry (`SIMULATED VESSEL TELEMETRY`)

## Routing, Risk, POLARIS & Fuel
- `POST /api/routes/optimize` — Computes 4 Pareto routes (`recommended`, `fastest`, `fuel_efficient`, `alternative`) or returns `NO FEASIBLE ROUTE` on invalid/land/fuel-infeasible inputs
- `POST /api/routes/recalculate` — Dynamic hazard replanning check against predicted iceberg coordinates
- `GET /api/routing/pareto` — Pareto frontier extraction across risk, fuel, and transit time
- `GET /api/routing/sensitivity` — Weight perturbation sensitivity analysis (`+/-10%`)
- `GET /api/routing/export/rtz` — IEC 61174 RTZ XML export (research prototype)
- `GET /api/routing/export/gpx` — GPX 1.1 XML export (research prototype)
- `GET /api/risk` / `POST /api/risk/evaluate` — 5-pillar environmental risk breakdown
- `POST /api/polaris` — IMO MSC.1/Circ.1519 POLARIS RIO calculator
- `POST /api/fuel/lindqvist` — Lindqvist (1989) ice resistance & fuel burn model

## Simulation, Copilot, Alerts & Reports
- `POST /api/simulation/run` — Counterfactual What-If environmental perturbation simulation
- `POST /api/ai/query` — Grounded CRYOVANTA COPILOT Q&A with epistemic evidence breakdown
- `POST /api/ai/briefing` — Executive Antarctic navigation briefing
- `GET /api/alerts` / `POST /api/alerts/{alert_id}/acknowledge` — Active advisories & acknowledgment
- `POST /api/missions` / `GET /api/missions` / `GET /api/missions/{mission_id}` — Expedition mission CRUD
- `GET /api/report/export` — Download CRYOVANTA AI PDF Mission Report
- `GET /api/report/export/csv` — Download route waypoint telemetry CSV
- `GET /api/report/export/json` — Download full mission JSON bundle
