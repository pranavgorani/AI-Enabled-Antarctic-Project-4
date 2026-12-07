# CRYOVANTA AI — Testing & Verification Guide

## 1. Backend Python Test Suite (`pytest`)
Run the full unit, scientific, edge-case, AI grounding, and API test suite:
```bash
pytest -v
```
Test suites:
- `tests/test_ai_grounding.py`: 20-question grounded AI evaluation + regulatory disclaimer verification
- `tests/test_api_endpoints.py`: Core FastAPI endpoint contract tests
- `tests/test_cryovanta_upgrades.py`: CRYOVANTA branding, `NO FEASIBLE ROUTE` validation, data-mode honesty, multi-model sea-ice leads, alert acknowledgment, PDF/CSV/JSON exports
- `tests/test_edge_cases.py`: 17 geospatial/physics/security boundary tests
- `tests/test_fuel_model.py`: Lindqvist & polar fuel resistance tests
- `tests/test_iceberg_trajectory.py`: Physics drift & hazard classification
- `tests/test_monte_carlo.py`: Stochastic ensemble probability corridor tests
- `tests/test_polaris.py`: IMO POLARIS RIO tests
- `tests/test_risk_engine.py`: 5-pillar MCDA risk tests
- `tests/test_routing_optimizer.py`: A* & dynamic replanning tests
- `tests/test_sea_ice_model.py`: Sea-ice classification & multi-lead forecasts
- `tests/test_simulation.py`: What-If counterfactual simulation tests

## 2. Frontend Type-Check & Build
```bash
cd frontend
npm run lint
npm run build
```

## 3. Browser End-to-End Verification
Start FastAPI (`uvicorn api.index:app --port 8765`) and execute Playwright verification across landing page, 3D/2D globe switching, guided demo mission, route optimization, `NO FEASIBLE ROUTE` checks, Vessel Digital Twin, Scenario Simulator, Copilot, Alert Center, Reports, offline mode, and responsive viewports (`360px` to `1920px`).
