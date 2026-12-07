"""AI Decision Support and Briefing endpoints for CRYOVANTA COPILOT."""
import os
from fastapi import APIRouter
from pydantic import BaseModel, Field
from app.services.ai_assistant import ai_assistant

router = APIRouter(prefix="/api/ai", tags=["AI Navigator"])


class AIQueryRequest(BaseModel):
    query: str = Field(..., min_length=1, max_length=1000)


class BriefingRequest(BaseModel):
    mission_name: str = "Antarctic Research Mission Alpha"
    vessel_name: str = "RV Bharati Explorer"
    destination: str = "Maitri Research Station"
    forecast_window: str = "72 Hours"


@router.post("/query")
def query_ai_assistant(req: AIQueryRequest):
    """Answers operational questions grounded in actual environmental and routing data."""
    res = ai_assistant.query_with_evidence(req.query)
    mode = os.getenv("DATA_MODE", "demo").upper()
    return {
        "status": "success",
        "copilot": "CRYOVANTA COPILOT",
        "query": req.query,
        "response": res["answer"],
        "answer": res["answer"],
        "tools_called": res["tools_called"],
        "evidence": res["evidence"],
        "epistemic_breakdown": res["epistemic_breakdown"],
        "confidence": res["confidence"],
        "disclaimer": res["disclaimer"],
        "data_mode": f"{mode} DATA — NOT FOR REAL-WORLD NAVIGATION",
        "timestamp": res["timestamp"]
    }


@router.post("/briefing")
def generate_briefing(req: BriefingRequest):
    """Generates an executive Antarctic Navigation Briefing."""
    briefing = ai_assistant.generate_briefing(
        mission_name=req.mission_name,
        vessel_name=req.vessel_name,
        destination=req.destination,
        forecast_window=req.forecast_window
    )
    mode = os.getenv("DATA_MODE", "demo").upper()
    return {
        "status": "success",
        "copilot": "CRYOVANTA COPILOT",
        "briefing": briefing,
        "data_mode": f"{mode} DATA — NOT FOR REAL-WORLD NAVIGATION"
    }
