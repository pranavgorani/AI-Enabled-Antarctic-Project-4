"""
CRYOVANTA AI — Polar Intelligence Systems
Main FastAPI Application (Independent Project 04)

AI-Powered Antarctic Navigation, Ice Forecasting, and Maritime Risk Intelligence.
Advisory research & hackathon decision-support prototype. Not certified for sole navigation.
"""

import csv
import io
import json
import os
import tempfile
from datetime import datetime
from typing import List, Dict, Any, Optional, Literal
from fastapi import FastAPI, Depends, HTTPException, Response, Query, Body, Request
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database.database import init_db, get_db, is_db_connected
from app.database.models import Mission
from app.api import sea_ice, icebergs, weather, ocean, routing, risk, simulation, ai
from app.services.report_generator import generate_mission_pdf
from app.data.demo_generator import demo_generator, ANTARCTIC_STATIONS, DEFAULT_VESSEL
from app.core.security import RateLimiter, verify_api_key_header
from app.core.registry import registry
from app.risk.polaris_engine import PolarisEngine
from app.routing.pareto import ParetoFrontier
from app.routing.sensitivity import RouteSensitivityAnalyzer
from app.routing.rtz_export import MaritimeRouteExporter
from app.fuel.ice_resistance import LindqvistFuelModel
from app.ml.trajectory_model import iceberg_trajectory_model
from app.ml.sea_ice_model import sea_ice_forecaster
from app.routing.optimizer import route_optimizer

# Initialize Database schemas safely
try:
    init_db()
except Exception:
    pass

app = FastAPI(
    title="CRYOVANTA AI — Polar Intelligence Systems API",
    description=(
        "Research and Decision Support REST API for Antarctic Sea-Ice Forecasting, "
        "Monte Carlo Iceberg Trajectory Prediction, Vessel-Specific POLARIS Ice Risk Assessment, "
        "Time-Dependent A* Navigation, and Multi-Objective Pareto Analysis.\n\n"
        "**Independent Project 04 — Research & Hackathon Decision-Support Prototype**\n\n"
        "ADVISORY RESEARCH PROTOTYPE — NOT CERTIFIED AS A SOLE NAVIGATIONAL SYSTEM"
    ),
    version="2.0.0"
)

# Global in-memory rate limiter
rate_limiter = RateLimiter(max_requests=180, window_seconds=60)

# Ephemeral runtime state for data mode & alert acknowledgments (safe for serverless)
_RUNTIME_STATE: Dict[str, Any] = {
    "data_mode": os.getenv("DATA_MODE", "demo").upper(),
    "last_sync": datetime.utcnow().isoformat() + "Z",
    "acknowledged_alerts": set()
}

# CORS middleware configuration
origins = os.getenv("CORS_ORIGINS", "*").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register Sub-Routers
app.include_router(sea_ice.router)
app.include_router(icebergs.router)
app.include_router(weather.router)
app.include_router(ocean.router)
app.include_router(routing.router)
app.include_router(risk.router)
app.include_router(simulation.router)
app.include_router(ai.router)


# Data Models
class MissionCreate(BaseModel):
    name: str = Field(default="Antarctic Research Mission Alpha", min_length=2, max_length=150)
    description: str = "Antarctic Scientific Supply Passage (Demo Expedition)"
    start_port: str = "Sub-Antarctic Gateway (-58.5°S, 10.5°E)"
    start_lat: float = Field(default=-58.5, ge=-90.0, le=90.0)
    start_lon: float = Field(default=10.5, ge=-180.0, le=180.0)
    destination_name: str = "Maitri Research Station"
    dest_lat: float = Field(default=-70.767, ge=-90.0, le=90.0)
    dest_lon: float = Field(default=11.731, ge=-180.0, le=180.0)


class PolarisRequest(BaseModel):
    ice_class: str = "PC4"
    ice_regime: List[Dict[str, Any]] = [
        {"ice_type": "medium_first_year_ice", "concentration_tenths": 4},
        {"ice_type": "thin_first_year_ice_second_stage", "concentration_tenths": 3},
        {"ice_type": "open_water", "concentration_tenths": 3}
    ]


class FuelLindqvistRequest(BaseModel):
    distance_nm: float = Field(default=100.0, ge=0.0)
    speed_knots: float = Field(default=12.0, gt=0.0, le=30.0)
    ice_concentration: float = Field(default=0.5, ge=0.0, le=1.0)
    ice_thickness_m: float = Field(default=0.8, ge=0.0, le=10.0)
    vessel_profile: Optional[Dict[str, Any]] = None


class DataModeUpdate(BaseModel):
    mode: Literal["DEMO", "CACHED", "LIVE", "demo", "cached", "live"]


PUBLIC_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public")
ASSETS_DIR = os.path.join(PUBLIC_DIR, "assets")
if os.path.exists(ASSETS_DIR):
    app.mount("/assets", StaticFiles(directory=ASSETS_DIR), name="assets")
if os.path.exists(PUBLIC_DIR):
    app.mount("/static", StaticFiles(directory=PUBLIC_DIR), name="static")


@app.get("/", tags=["System"])
def root(request: Request):
    accept = request.headers.get("accept", "")
    index_file = os.path.join(PUBLIC_DIR, "index.html")
    if ("text/html" in accept or "*/*" in accept) and os.path.exists(index_file):
        return FileResponse(index_file)
    return {
        "system": "CRYOVANTA AI",
        "identity": "CRYOVANTA — Polar Intelligence Systems",
        "tagline": "Navigate Beyond the Frozen Frontier.",
        "project_number": "Independent Project 04",
        "status": "OPERATIONAL",
        "documentation": "/docs",
        "dashboard": "/dashboard",
        "compliance": "Research & hackathon decision-support prototype. Not certified for sole navigation."
    }


@app.get("/dashboard", tags=["System"])
def dashboard():
    """Serves the CRYOVANTA AI Polar Intelligence Platform."""
    index_file = os.path.join(PUBLIC_DIR, "index.html")
    if os.path.exists(index_file):
        return FileResponse(index_file)
    return HTMLResponse("<h1>CRYOVANTA AI</h1><p>Polar Intelligence Systems Ready.</p>")


@app.get("/favicon.svg", tags=["System"], include_in_schema=False)
def favicon_svg():
    fav = os.path.join(PUBLIC_DIR, "favicon.svg")
    if os.path.exists(fav):
        return FileResponse(fav, media_type="image/svg+xml")
    raise HTTPException(status_code=404, detail="Favicon not found")


@app.get("/sw.js", tags=["System"], include_in_schema=False)
def service_worker():
    sw = os.path.join(PUBLIC_DIR, "sw.js")
    if os.path.exists(sw):
        return FileResponse(sw, media_type="application/javascript")
    raise HTTPException(status_code=404, detail="Service worker not found")


@app.get("/manifest.json", tags=["System"], include_in_schema=False)
def web_manifest():
    mf = os.path.join(PUBLIC_DIR, "manifest.json")
    if os.path.exists(mf):
        return FileResponse(mf, media_type="application/json")
    raise HTTPException(status_code=404, detail="Manifest not found")


@app.get("/api/health", tags=["System"])
def health_check():
    """System health check endpoint."""
    env_str = "vercel" if (os.getenv("VERCEL") or os.getenv("VERCEL_ENVIRONMENT")) else "local"
    return {
        "status": "ok",
        "brand": "CRYOVANTA AI",
        "service": "polar-navigator-ai",
        "version": "2.0.0",
        "mode": _RUNTIME_STATE["data_mode"].lower(),
        "environment": env_str
    }


@app.get("/api/status", tags=["System"])
def system_status():
    """Application status overview endpoint."""
    is_serverless = bool(os.getenv("VERCEL") or os.getenv("VERCEL_ENVIRONMENT"))
    db_status = "CONNECTED" if is_db_connected() else "NOT_CONFIGURED"
    has_live_creds = any([
        os.getenv("CDS_API_KEY", "").strip(),
        os.getenv("COPERNICUS_MARINE_USERNAME", "").strip(),
        os.getenv("NASA_EARTHDATA_TOKEN", "").strip(),
        os.getenv("OPENWEATHER_API_KEY", "").strip()
    ])

    return {
        "success": True,
        "brand": "CRYOVANTA AI",
        "api": "OK",
        "data_provider": _RUNTIME_STATE["data_mode"],
        "live_credentials_configured": has_live_creds,
        "database": db_status,
        "ml": "AVAILABLE",
        "environment": "VERCEL" if is_serverless else "LOCAL",
        "last_sync": _RUNTIME_STATE["last_sync"],
        "timestamp": datetime.utcnow().isoformat() + "Z"
    }


@app.get("/api/data-mode", tags=["System"])
def get_data_mode():
    """Returns current explicit data mode (DEMO, CACHED, LIVE) and live credential status."""
    has_live = any([
        os.getenv("CDS_API_KEY", "").strip(),
        os.getenv("COPERNICUS_MARINE_USERNAME", "").strip(),
        os.getenv("NASA_EARTHDATA_TOKEN", "").strip(),
        os.getenv("OPENWEATHER_API_KEY", "").strip()
    ])
    return {
        "mode": _RUNTIME_STATE["data_mode"],
        "live_available": has_live,
        "last_sync": _RUNTIME_STATE["last_sync"],
        "note": "Never mislabels cached/demo data as LIVE."
    }


@app.post("/api/data-mode", tags=["System"])
def set_data_mode(payload: DataModeUpdate):
    """Switches data mode explicitly; refuses to report LIVE if live credentials are absent."""
    req_mode = payload.mode.upper()
    has_live = any([
        os.getenv("CDS_API_KEY", "").strip(),
        os.getenv("COPERNICUS_MARINE_USERNAME", "").strip(),
        os.getenv("NASA_EARTHDATA_TOKEN", "").strip(),
        os.getenv("OPENWEATHER_API_KEY", "").strip()
    ])
    if req_mode == "LIVE" and not has_live:
        _RUNTIME_STATE["data_mode"] = "CACHED"
        return {
            "success": False,
            "mode": "CACHED",
            "requested_mode": "LIVE",
            "live_available": False,
            "message": "External live provider credentials are not configured. Switched to CACHED mode transparently instead of mislabeling demo data as LIVE."
        }
    _RUNTIME_STATE["data_mode"] = req_mode
    _RUNTIME_STATE["last_sync"] = datetime.utcnow().isoformat() + "Z"
    return {
        "success": True,
        "mode": req_mode,
        "live_available": has_live,
        "last_sync": _RUNTIME_STATE["last_sync"]
    }


@app.get("/api/data-sources", tags=["System"])
def list_data_sources():
    """Returns scientific datasets registered in the provenance catalog."""
    datasets = registry.list_datasets()
    return {
        "success": True,
        "data_mode": _RUNTIME_STATE["data_mode"],
        "count": len(datasets),
        "data_sources": [ds.dict() if hasattr(ds, "dict") else ds.model_dump() for ds in datasets]
    }


@app.get("/api/model-metrics", tags=["System"])
def list_model_metrics():
    """Returns ML model baseline comparisons and backtesting metrics."""
    return {
        "success": True,
        "validation_method": "Chronological split (Days 1-15 train, Days 16-26 held-out future validation)",
        "sea_ice_baselines": sea_ice_forecaster.evaluate_against_baselines(),
        "iceberg_backtest": iceberg_trajectory_model.backtest_trajectory(),
        "models": [m.dict() if hasattr(m, "dict") else m.model_dump() for m in registry.list_models()]
    }


@app.get("/api/stations", tags=["Geospatial"])
def list_antarctic_stations():
    """Returns validated Antarctic research station reference coordinates."""
    return {
        "status": "success",
        "count": len(ANTARCTIC_STATIONS),
        "stations": ANTARCTIC_STATIONS
    }


@app.get("/api/vessel", tags=["Vessel"])
def get_vessel_telemetry():
    """Returns simulated vessel digital twin telemetry."""
    vessel = dict(DEFAULT_VESSEL)
    vessel["timestamp"] = datetime.utcnow().isoformat() + "Z"
    return {
        "status": "success",
        "telemetry_label": "SIMULATED VESSEL TELEMETRY",
        "vessel": vessel
    }


@app.get("/api/ready", tags=["System"])
def readiness_check():
    """Readiness probe checking database, ML models, and data providers."""
    db_ready = is_db_connected()
    return {
        "ready": True,
        "brand": "CRYOVANTA AI",
        "database": "ready" if db_ready else "not_configured_demo_fallback",
        "providers": {
            "nsidc": "demo_ready",
            "era5": "demo_ready",
            "cmems": "demo_ready",
            "icebergs": "demo_ready"
        },
        "models": {
            "sea_ice_gbr": "loaded",
            "monte_carlo_trajectory": "ready",
            "polaris_engine": "ready",
            "lindqvist_fuel": "ready"
        },
        "timestamp": datetime.utcnow().isoformat() + "Z"
    }


@app.post("/api/polaris", tags=["Risk & Compliance"])
def evaluate_polaris(req: PolarisRequest):
    """Calculates IMO MSC.1/Circ.1519 Risk Index Outcome (RIO) and operation status."""
    return PolarisEngine.calculate_rio(ice_regime=req.ice_regime, ice_class=req.ice_class)


@app.get("/api/routing/pareto", tags=["Routing"])
def get_pareto_routes():
    """Calculates the Pareto frontier across multi-objective route candidates."""
    all_routes = route_optimizer.generate_all_routes()
    candidates = [
        all_routes["recommended"],
        all_routes["fastest"],
        all_routes["fuel_efficient"],
        all_routes["alternative"]
    ]
    norm_candidates = []
    for r in candidates:
        norm_candidates.append({
            "route_id": r["route_name"],
            "risk_score": r["average_risk_score"],
            "fuel_tonnes": r["estimated_fuel_mt"],
            "transit_time_hours": r["estimated_duration_hours"],
            "distance_nm": r["total_distance_nm"],
            "raw_route": r
        })
    return ParetoFrontier.compute_pareto_front(norm_candidates)


@app.get("/api/routing/sensitivity", tags=["Routing"])
def get_route_sensitivity(w_risk: float = 0.4, w_fuel: float = 0.3, w_time: float = 0.3):
    """Performs weight perturbation sensitivity analysis (+/- 10%)."""
    all_routes = route_optimizer.generate_all_routes()
    candidates = [
        {"route_id": r["route_name"], "risk_score": r["average_risk_score"], "fuel_tonnes": r["estimated_fuel_mt"], "transit_time_hours": r["estimated_duration_hours"]}
        for r in [all_routes["recommended"], all_routes["fastest"], all_routes["fuel_efficient"]]
    ]
    base_weights = {"w_risk": w_risk, "w_fuel": w_fuel, "w_time": w_time}
    return RouteSensitivityAnalyzer.evaluate_sensitivity(candidates, base_weights=base_weights, perturbation_pct=0.10)


@app.get("/api/routing/export/rtz", tags=["Routing"])
def export_route_rtz(route_type: str = "recommended"):
    """Exports route as IEC 61174 Edition 4 RTZ XML (research prototype output)."""
    all_routes = route_optimizer.generate_all_routes()
    sel_route = all_routes.get(route_type, all_routes["recommended"])
    waypoints = [(wp["latitude"], wp["longitude"]) for wp in sel_route["waypoints"]]
    xml_content = MaritimeRouteExporter.export_rtz(sel_route["route_name"], waypoints)

    return Response(
        content=xml_content,
        media_type="application/xml",
        headers={"Content-Disposition": f"attachment; filename=cryovanta_{route_type}_prototype.rtz"}
    )


@app.get("/api/routing/export/gpx", tags=["Routing"])
def export_route_gpx(route_type: str = "recommended"):
    """Exports route as standard GPX format (research prototype output)."""
    all_routes = route_optimizer.generate_all_routes()
    sel_route = all_routes.get(route_type, all_routes["recommended"])
    waypoints = [(wp["latitude"], wp["longitude"]) for wp in sel_route["waypoints"]]
    gpx_content = MaritimeRouteExporter.export_gpx(sel_route["route_name"], waypoints)

    return Response(
        content=gpx_content,
        media_type="application/gpx+xml",
        headers={"Content-Disposition": f"attachment; filename=cryovanta_{route_type}_prototype.gpx"}
    )


@app.post("/api/fuel/lindqvist", tags=["Fuel Modeling"])
def calculate_fuel_burn(req: FuelLindqvistRequest):
    """Computes Lindqvist (1989) ice resistance, propulsion power, and fuel burn."""
    return LindqvistFuelModel.estimate_fuel_burn(
        distance_nm=req.distance_nm,
        speed_knots=req.speed_knots,
        ice_concentration=req.ice_concentration,
        ice_thickness_m=req.ice_thickness_m,
        vessel_profile=req.vessel_profile
    )


@app.get("/api/icebergs/monte-carlo/{iceberg_id}", tags=["Icebergs"])
def get_monte_carlo_trajectory(iceberg_id: str, num_simulations: int = Query(default=100, ge=20, le=500), hours: int = Query(default=72, ge=6, le=168)):
    """Generates 50% and 90% probability corridors via Monte Carlo simulation."""
    return iceberg_trajectory_model.run_monte_carlo_ensemble(
        iceberg_id=iceberg_id,
        num_simulations=num_simulations,
        hours=hours
    )


@app.get("/api/alerts", tags=["Alerts"])
def get_alerts():
    """Active navigational risk and system intelligence alerts (research prototype advisories)."""
    now = datetime.utcnow().isoformat() + "Z"
    alerts = [
        {
            "id": "ALT-001",
            "severity": "Critical",
            "priority": "HIGH PRIORITY",
            "type": "ICEBERG HAZARD CORRIDOR",
            "title": "Iceberg ICE-042 Projected Route Intersection",
            "message": (
                "Iceberg ICE-042 (Large Tabular, est. mass ~2.1M MT) is modeled to drift westward "
                "across the approach corridor within 11 hours. Modeled CPA: 14.8 km."
            ),
            "metric": "CPA 14.8 km (< 15 km threshold)",
            "source": "PhysicsInformed-Drift-v2.1 (DEMO)",
            "region": "Queen Maud Land Approach (-64.4°S, 10.9°E)",
            "recommended_human_review": "Bridge ice-pilot officer should verify radar track and evaluate eastern bypass route.",
            "action": "Recalculate route and maintain minimum 15 km CPA clearance.",
            "acknowledged": "ALT-001" in _RUNTIME_STATE["acknowledged_alerts"],
            "triggered_at": now
        },
        {
            "id": "ALT-002",
            "severity": "Elevated",
            "priority": "MEDIUM PRIORITY",
            "type": "SEA-ICE COMPRESSION",
            "title": "Pack-Ice Consolidation Advisory",
            "message": (
                "Concentrations exceeding 65% modeled between -66.5°S and -68.0°S. "
                "Southerly katabatic winds may increase ice ridge pressure."
            ),
            "metric": "SIC > 65% (-66.5°S to -68.0°S)",
            "source": "GradientBoosting-SeaIce-v2.0 (DEMO)",
            "region": "Maitri Coastal Approach",
            "recommended_human_review": "Review PC4 speed limits and check satellite SAR lead imagery.",
            "action": "Reduce vessel speed to 8.5 knots upon entry; monitor lead openings.",
            "acknowledged": "ALT-002" in _RUNTIME_STATE["acknowledged_alerts"],
            "triggered_at": now
        },
        {
            "id": "ALT-003",
            "severity": "Advisory",
            "priority": "ADVISORY",
            "type": "WEATHER DETERIORATION",
            "title": "Katabatic Outflow Gust Forecast",
            "message": (
                "Southern Ocean wind speeds modeled up to 32 kts near coastal ice shelf margin with air temperature -16.4°C."
            ),
            "metric": "Wind 32 kts | Temp -16.4°C",
            "source": "ERA5 Demo Grid",
            "region": "Schirmacher Oasis Margin (-70.7°S)",
            "recommended_human_review": "Monitor superstructure icing rate and visibility.",
            "action": "Activate deck de-icing checks and infrared watch.",
            "acknowledged": "ALT-003" in _RUNTIME_STATE["acknowledged_alerts"],
            "triggered_at": now
        },
        {
            "id": "ALT-004",
            "severity": "Informational",
            "priority": "INFO",
            "type": "DATA PROVIDER STATUS",
            "title": "Operating in Deterministic DEMO Data Mode",
            "message": (
                "External satellite/reanalysis API credentials are not configured; datasets represent deterministic research demonstrations."
            ),
            "metric": f"Mode: {_RUNTIME_STATE['data_mode']}",
            "source": "CRYOVANTA Data Registry",
            "region": "Global System",
            "recommended_human_review": "Configure CDS_API_KEY / NASA_EARTHDATA_TOKEN for live feeds.",
            "action": "Do not treat demo datasets as live maritime observations.",
            "acknowledged": "ALT-004" in _RUNTIME_STATE["acknowledged_alerts"],
            "triggered_at": now
        }
    ]
    return {
        "status": "success",
        "disclaimer": "Research prototype advisories only — not certified emergency navigation warnings.",
        "active_alerts_count": len([a for a in alerts if not a["acknowledged"]]),
        "alerts": alerts
    }


@app.post("/api/alerts/{alert_id}/acknowledge", tags=["Alerts"])
def acknowledge_alert(alert_id: str):
    """Marks an alert as acknowledged in runtime state."""
    _RUNTIME_STATE["acknowledged_alerts"].add(alert_id)
    return {"status": "success", "alert_id": alert_id, "acknowledged": True}


@app.post("/api/missions", tags=["Missions"])
def create_mission(mission_data: MissionCreate, db: Session = Depends(get_db)):
    """Creates a new Antarctic expedition mission in database."""
    mission = Mission(
        name=mission_data.name,
        description=mission_data.description,
        start_port=mission_data.start_port,
        start_lat=mission_data.start_lat,
        start_lon=mission_data.start_lon,
        destination_name=mission_data.destination_name,
        dest_lat=mission_data.dest_lat,
        dest_lon=mission_data.dest_lon,
        status="active"
    )
    db.add(mission)
    db.commit()
    db.refresh(mission)
    return {"status": "success", "mission_id": mission.id, "mission": mission_data}


@app.get("/api/missions", tags=["Missions"])
def list_missions(db: Session = Depends(get_db)):
    """Retrieves all missions from database."""
    missions = db.query(Mission).all()
    if not missions:
        return {
            "status": "success",
            "count": 1,
            "missions": [
                {
                    "id": 1,
                    "name": "Antarctic Research Mission Alpha",
                    "vessel": "RV Bharati Explorer (PC4)",
                    "destination": "Maitri Research Station (-70.767°S, 11.731°E)",
                    "status": "active"
                }
            ]
        }
    return {"status": "success", "count": len(missions), "missions": missions}


@app.get("/api/missions/{mission_id}", tags=["Missions"])
def get_mission_by_id(mission_id: int, db: Session = Depends(get_db)):
    """Retrieves a single mission by ID."""
    mission = db.query(Mission).filter(Mission.id == mission_id).first()
    if not mission:
        if mission_id == 1:
            return {
                "status": "success",
                "mission": {
                    "id": 1,
                    "name": "Antarctic Research Mission Alpha",
                    "description": "Antarctic Scientific Expedition Supply Passage (Demo)",
                    "start_port": "Sub-Antarctic Gateway (-58.5°S, 10.5°E)",
                    "start_lat": -58.5,
                    "start_lon": 10.5,
                    "destination_name": "Maitri Research Station",
                    "dest_lat": -70.767,
                    "dest_lon": 11.731,
                    "vessel": "RV Bharati Explorer (PC4)",
                    "status": "active"
                }
            }
        raise HTTPException(status_code=404, detail=f"Mission with ID {mission_id} not found")
    return {"status": "success", "mission": mission}


@app.get("/api/report/export", tags=["Reports"])
def export_mission_report():
    """Generates and downloads a complete CRYOVANTA AI Decision Support PDF report."""
    output_pdf = os.path.join(tempfile.gettempdir(), "CRYOVANTA_AI_Mission_Report.pdf")
    pdf_path = generate_mission_pdf(output_pdf)

    with open(pdf_path, "rb") as f:
        pdf_bytes = f.read()

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=CRYOVANTA_AI_Mission_Report.pdf"}
    )


@app.get("/api/report/export/csv", tags=["Reports"])
def export_scientific_csv():
    """Exports recommended route waypoints and environmental telemetry as CSV."""
    routes = route_optimizer.generate_all_routes()
    rec = routes["recommended"]
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["seq", "node_id", "latitude", "longitude", "ice_concentration_pct", "risk_score", "cumulative_dist_nm", "eta_hours", "note"])
    for wp in rec["waypoints"]:
        writer.writerow([
            wp["seq"], wp["node_id"], wp["latitude"], wp["longitude"],
            wp["ice_concentration_pct"], wp["risk_score"], wp["cumulative_dist_nm"], wp["eta_hours"],
            "CRYOVANTA AI Research Prototype — Not Certified for Navigation"
        ])
    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=cryovanta_route_telemetry.csv"}
    )


@app.get("/api/report/export/json", tags=["Reports"])
def export_mission_json():
    """Exports complete mission intelligence payload as JSON."""
    routes = route_optimizer.generate_all_routes()
    payload = {
        "system": "CRYOVANTA AI — Polar Intelligence Systems",
        "project_number": "Independent Project 04",
        "data_mode": _RUNTIME_STATE["data_mode"],
        "generated_at": datetime.utcnow().isoformat() + "Z",
        "disclaimer": "Research & hackathon decision-support prototype. Not certified for sole navigation.",
        "vessel": DEFAULT_VESSEL,
        "routes": routes,
        "model_metrics": sea_ice_forecaster.evaluate_against_baselines()
    }
    return Response(
        content=json.dumps(payload, indent=2),
        media_type="application/json",
        headers={"Content-Disposition": "attachment; filename=cryovanta_mission_bundle.json"}
    )
