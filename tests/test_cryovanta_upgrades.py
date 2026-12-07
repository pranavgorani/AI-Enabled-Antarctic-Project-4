"""Regression and feature tests for CRYOVANTA AI upgrades."""
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_cryovanta_identity_and_static_assets():
    r_root = client.get("/", headers={"accept": "application/json"})
    assert r_root.status_code == 200
    assert r_root.json()["system"] == "CRYOVANTA AI"

    r_html = client.get("/", headers={"accept": "text/html"})
    assert r_html.status_code == 200
    assert "CRYOVANTA AI" in r_html.text

    r_dash = client.get("/dashboard")
    assert r_dash.status_code == 200
    assert "CRYOVANTA AI" in r_dash.text

    r_fav = client.get("/favicon.svg")
    assert r_fav.status_code == 200


def test_vessel_and_stations_endpoints():
    r_v = client.get("/api/vessel")
    assert r_v.status_code == 200
    data = r_v.json()
    assert data["telemetry_label"] == "SIMULATED VESSEL TELEMETRY"
    assert data["vessel"]["is_live_ais"] is False

    r_s = client.get("/api/stations")
    assert r_s.status_code == 200
    names = [s["name"] for s in r_s.json()["stations"]]
    assert "Maitri Research Station" in names
    assert "Bharati Research Station" in names


def test_data_mode_prevents_fake_live_labeling():
    r = client.post("/api/data-mode", json={"mode": "LIVE"})
    assert r.status_code == 200
    payload = r.json()
    if not payload["live_available"]:
        assert payload["mode"] == "CACHED"
        assert payload["success"] is False

    r_demo = client.post("/api/data-mode", json={"mode": "DEMO"})
    assert r_demo.status_code == 200
    assert r_demo.json()["mode"] == "DEMO"


def test_sea_ice_models_and_lead_validation():
    for lead in (24, 48, 72, 168):
        r = client.get(f"/api/sea-ice/forecast?lead_hours={lead}&model_type=random_forest")
        assert r.status_code == 200
        j = r.json()
        assert j["lead_hours"] == lead
        assert "uncertainty_rmse_pct" in j
        assert len(j["forecast"]) > 0

    r_bad = client.get("/api/sea-ice/forecast?lead_hours=99")
    assert r_bad.status_code == 422


def test_route_no_feasible_route_validation():
    # Invalid latitude > 90
    r_inv = client.post("/api/routes/optimize", json={
        "start_lat": 120.0, "start_lon": 10.0, "dest_lat": -70.7, "dest_lon": 11.7
    })
    assert r_inv.status_code == 200
    assert r_inv.json()["feasible"] is False
    assert r_inv.json()["status"] == "NO FEASIBLE ROUTE"

    # Destination on deep Antarctic ice sheet
    r_land = client.post("/api/routes/optimize", json={
        "start_lat": -60.0, "start_lon": 10.0, "dest_lat": -82.0, "dest_lon": 15.0
    })
    assert r_land.status_code == 200
    assert r_land.json()["feasible"] is False
    assert r_land.json()["status"] == "NO FEASIBLE ROUTE"

    # Insufficient fuel capacity
    r_fuel = client.post("/api/routes/optimize", json={
        "start_lat": -58.5, "start_lon": 10.5, "dest_lat": -70.767, "dest_lon": 11.731,
        "fuel_capacity_mt": 5.0
    })
    assert r_fuel.status_code == 200
    assert r_fuel.json()["feasible"] is False
    assert r_fuel.json()["status"] == "NO FEASIBLE ROUTE"


def test_model_metrics_and_exports():
    r_mm = client.get("/api/model-metrics")
    assert r_mm.status_code == 200
    baselines = r_mm.json()["sea_ice_baselines"]
    models_seen = {b["model"] for b in baselines}
    assert "GradientBoosting-SeaIce-v2.0" in models_seen
    assert "RandomForest-SeaIce-v2.0" in models_seen
    assert "Persistence Baseline" in models_seen
    assert all("validation_samples" in b and "inference_latency_ms" in b for b in baselines)

    r_csv = client.get("/api/report/export/csv")
    assert r_csv.status_code == 200
    assert "CRYOVANTA AI" in r_csv.text

    r_json = client.get("/api/report/export/json")
    assert r_json.status_code == 200
    assert "CRYOVANTA AI" in r_json.text

    r_pdf = client.get("/api/report/export")
    assert r_pdf.status_code == 200
    assert r_pdf.content[:4] == b"%PDF"


def test_alert_acknowledgment():
    r_ack = client.post("/api/alerts/ALT-001/acknowledge")
    assert r_ack.status_code == 200
    assert r_ack.json()["acknowledged"] is True

    r_list = client.get("/api/alerts")
    assert r_list.status_code == 200
    alt1 = next(a for a in r_list.json()["alerts"] if a["id"] == "ALT-001")
    assert alt1["acknowledged"] is True
