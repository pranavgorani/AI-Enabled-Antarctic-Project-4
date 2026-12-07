# System Architecture & Engineering Design
## CRYOVANTA AI — Polar Intelligence Systems (Independent Project 04)

> **Compliance & Legal Notice:**  
> Independent scientific research & hackathon decision-support prototype (SIH prototype).  
> Advisory decision support only. Not certified for sole operational navigation.

---

### 1. High-Level Architecture Overview

CRYOVANTA AI is an evidence-driven polar intelligence platform for Southern Ocean expedition research. It pairs a React + TypeScript + Three.js + Leaflet web platform (`frontend/` compiled to `public/`) with a FastAPI + Python scientific backend (`app/`), offline-first `DataResponse` provenance (`Live -> Cached -> Demo`), and serverless Vercel compatibility (`api/index.py`).

```
+-------------------------------------------------------------------------+
|                           PRESENTATION LAYER                            |
|  CRYOVANTA AI Web App (frontend/ -> public/, Glacier Light Theme)       |
|  - Three.js 3D Hero, Interactive 3D Antarctic Globe, Vessel Digital Twin |
|  - 2D Leaflet Fallback, Chart.js Diagnostics, 20 Modular Views            |
|  - Offline Expedition Mode (Service Worker sw.js + localStorage cache)  |
|  Streamlit Backup Workbench (streamlit_app.py)                          |
+------------------------------------+------------------------------------+
                                     | REST / JSON / PDF / CSV / GPX / RTZ
+------------------------------------v------------------------------------+
|                         FASTAPI & ENGINE LAYER                          |
|  4D Time-Dependent A* (`app/routing/`) | IMO POLARIS RIO (`app/risk/`)  |
|  - WGS84 Geodesic (`pyproj.Geod`)      | - PC1-PC7 YAML Tables          |
|  - Antimeridian Wrap & Land Mask       | - Dynamic Speed / Escort Flags |
|  Pareto Solver & Sensitivity           | Lindqvist (1989) Fuel Model    |
+------------------------------------+------------------------------------+
                                     |
+------------------------------------v------------------------------------+
|                          ANALYTICS & ML LAYER                           |
|  Sea-Ice Forecasting (`app/ml/sea_ice_model.py`, `metrics.py`)          |
|  - Chronological Train/Val Split (Days 1-15 train, Days 16-26 val)      |
|  - GradientBoosting, RandomForest, Ridge Linear AR, Persistence, Clim   |
|  Monte Carlo Iceberg Ensemble (`app/ml/iceberg_model.py`, 100-300 runs) |
|  CRYOVANTA Copilot (`app/services/ai_assistant.py`) with Epistemic Tags |
+------------------------------------+------------------------------------+
                                     |
+------------------------------------v------------------------------------+
|                      DATA ABSTRACTION & PROVENANCE                      |
|  Standardized DataResponse Envelope (`data_mode`: LIVE / CACHED / DEMO) |
|  - NSIDC Sea Ice Index, Copernicus ERA5, CMEMS Ocean, USNIC/BYU Icebergs|
|  - Indian Polar Stations (Maitri, Bharati) & Global Stations            |
|  - Simulated Vessel Telemetry (`RV Bharati Explorer`, `is_live_ais: false`)
+-------------------------------------------------------------------------+
```

---

### 2. Core Subsystems

#### 2.1 Provider Abstraction Hierarchy (`Live -> Cached -> Demo`)
To operate reliably in remote polar deployments and serverless environments:
1. **Live:** Fetches external feeds only when live credentials are configured (`GET /api/data-mode`, `POST /api/data-mode`). Switching from `demo` to `live` is refused when external credentials are absent so demo data is never mislabeled as live.
2. **Cached / Offline Expedition Mode:** Loads cached snapshots from local storage (`data/cache/` and browser Service Worker `/sw.js`).
3. **Demo / Simulated:** Generates deterministic cryospheric, iceberg, weather, and vessel telemetry labeled explicitly (`SIMULATED VESSEL TELEMETRY`).

#### 2.2 Vessel-Specific Ice Risk: IMO POLARIS (MSC.1/Circ.1519)
Computes the Risk Index Outcome:
$$\text{RIO} = \sum_{i} \left( C_i \times \text{RIV}_i \right)$$
using versioned tables in `config/polaris_riv.yaml` for Polar Classes `PC1` through `PC7`:
- $\text{RIO} \ge 0$: Normal Operation
- $-10 \le \text{RIO} < 0$: Elevated Operational Risk
- $\text{RIO} < -10$: Special Consideration Required (subject to icebreaker escort or non-entry)

#### 2.3 Monte Carlo Iceberg Trajectory Ensemble
Generates 100-300 stochastic perturbations across wind speed/heading, current speed/heading, and radar fix uncertainty to compute 50% core and 90% uncertainty corridors across 24h, 48h, and 72h horizons.

#### 2.4 Time-Dependent Geodesic A* Pathfinder
Uses WGS84 geodesic distances (`pyproj.Geod`), continental and ice-shelf collision checks (`app/geospatial/land_mask.py` with coastal approaches for Maitri and Bharati), antimeridian wrapping in `build_grid`, fuel-capacity checks, and time-varying ice penalties. Unreachable or blocked requests return `NO FEASIBLE ROUTE` rather than fabricated paths.

#### 2.5 Maritime Route Interchange & Reports
Supports IEC 61174 RTZ XML (`/api/route/export/rtz`), GPX 1.1 (`/api/route/export/gpx`), PDF expedition reports (`/api/report/export`), CSV (`/api/report/export/csv`), and JSON (`/api/report/export/json`).