"""
PDF Mission Report Generator
CRYOVANTA AI — Polar Intelligence Systems (Independent Project 04)

Generates comprehensive Antarctic Navigation Decision Support Mission PDF reports:
- CRYOVANTA AI Emblem & Identity Header
- Mission Summary & Vessel Profile
- Environmental Conditions & Data Freshness
- Sea-Ice Forecast & Model Uncertainty
- Iceberg Analysis & Trajectory Predictions
- Multi-Objective Route Comparison
- Risk & POLARIS Assessment
- Data Sources & Model Limitations
- Research Prototype Disclaimer
"""

import os
from datetime import datetime
from fpdf import FPDF
from app.services.ai_assistant import ai_assistant
from app.routing.optimizer import route_optimizer
from app.core.registry import registry


class PolarMissionPDF(FPDF):
    """Custom PDF document styling for CRYOVANTA AI."""

    def header(self):
        # Minimal geometric CRYOVANTA emblem (polar compass ring + ice facet)
        self.set_draw_color(8, 145, 178)  # #0891B2 Primary Accent
        self.set_line_width(0.6)
        self.ellipse(10, 9, 10, 10)
        self.line(15, 7.5, 15, 20.5)
        self.line(8.5, 14, 21.5, 14)

        self.set_xy(23, 9)
        self.set_font("Helvetica", "B", 13)
        self.set_text_color(16, 45, 67)  # Deep Navy #102D43
        self.cell(0, 6, "CRYOVANTA AI  |  Polar Intelligence Systems", ln=1, align="L")

        self.set_x(23)
        self.set_font("Helvetica", "I", 8.5)
        self.set_text_color(82, 103, 122)  # Secondary Text #52677A
        self.cell(0, 4.5, "Navigate Beyond the Frozen Frontier  -  Independent Research Project 04", ln=1, align="L")

        self.set_draw_color(220, 232, 239)
        self.line(10, 23, 200, 23)
        self.ln(7)

    def footer(self):
        self.set_y(-15)
        self.set_font("Helvetica", "I", 8)
        self.set_text_color(100, 116, 139)
        self.cell(
            0, 10,
            f"Page {self.page_no()}/{{nb}} | CRYOVANTA AI RESEARCH PROTOTYPE - NOT CERTIFIED FOR SOLE NAVIGATION",
            align="C"
        )


def generate_mission_pdf(output_path: str = "mission_report.pdf") -> str:
    """Generates the mission report PDF and saves it to output_path."""
    pdf = PolarMissionPDF()
    pdf.alias_nb_pages()
    pdf.add_page()
    pdf.set_auto_page_break(auto=True, margin=15)

    routes = route_optimizer.generate_all_routes()
    rec = routes["recommended"]
    icebergs = ai_assistant.get_icebergs()
    weather = ai_assistant.get_weather(-64.5, 11.0)
    sea_ice_data = ai_assistant.get_sea_ice()
    polaris = ai_assistant.calculate_polaris_rio(ice_class="PC4")
    data_mode = os.getenv("DATA_MODE", "demo").upper()

    # Title Block
    pdf.set_font("Helvetica", "B", 15)
    pdf.set_text_color(3, 105, 161)  # Ocean Blue #0369A1
    pdf.cell(0, 9, "ANTARCTIC EXPEDITION DECISION-SUPPORT REPORT", ln=1, align="C")
    pdf.set_font("Helvetica", "", 9.5)
    pdf.set_text_color(82, 103, 122)
    pdf.cell(
        0, 5.5,
        f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S UTC')}  |  Data Mode: {data_mode} (Simulated Telemetry)",
        ln=1, align="C"
    )
    pdf.ln(4)

    # Section 1: Mission Summary
    pdf.set_font("Helvetica", "B", 11)
    pdf.set_text_color(16, 45, 67)
    pdf.cell(0, 7, "1. MISSION SUMMARY & VESSEL PROFILE (SIMULATED TELEMETRY)", ln=1)
    pdf.set_font("Helvetica", "", 9)
    pdf.set_text_color(30, 41, 59)
    pdf.multi_cell(0, 5, (
        "Mission: Antarctic Research Mission Alpha (Sub-Antarctic Gateway to Maitri)\n"
        "Vessel: RV Bharati Explorer (Call Sign: VLEXP-IND, Simulated Telemetry)\n"
        "Ice Class: Polar Class PC4 | IMO POLARIS RIO: "
        f"{polaris['rio']:+d} ({polaris['status']})\n"
        "Destination: Maitri Research Station (-70.767S, 11.731E, Schirmacher Oasis)\n"
        "Departure Staging: Sub-Antarctic Gateway (-58.5S, 10.5E)\n"
        f"Selected Track: Recommended Lower-Risk Route ({rec['total_distance_km']} km, ETA {rec['estimated_duration_hours']} hours)"
    ))
    pdf.ln(3)

    # Section 2: Environmental Conditions
    pdf.set_font("Helvetica", "B", 11)
    pdf.set_text_color(16, 45, 67)
    pdf.cell(0, 7, "2. ENVIRONMENTAL & METEOROLOGICAL TELEMETRY", ln=1)
    pdf.set_font("Helvetica", "", 9)
    pdf.set_text_color(30, 41, 59)
    pdf.multi_cell(0, 5, (
        f"Air Temperature: {weather.get('air_temp_c', -7.0)} C | Atmospheric Pressure: {weather.get('pressure_hpa', 984.0)} hPa\n"
        f"Wind Velocity: {weather.get('wind_speed_knots', 22.0)} kts from {weather.get('wind_direction_deg', 240)} deg\n"
        f"Significant Wave Height: {weather.get('wave_height_m', 2.2)} m (Attenuated inside pack ice)\n"
        f"Visibility: {weather.get('visibility_km', 18.0)} km"
    ))
    pdf.ln(3)

    # Section 3: Sea-Ice Forecast
    pdf.set_font("Helvetica", "B", 11)
    pdf.set_text_color(16, 45, 67)
    pdf.cell(0, 7, "3. SEA-ICE FORECAST & MODEL UNCERTAINTY", ln=1)
    pdf.set_font("Helvetica", "", 9)
    pdf.set_text_color(30, 41, 59)
    pdf.multi_cell(0, 5, (
        f"Forecasting Model: {sea_ice_data['model']} (Confidence: {int(sea_ice_data['forecast_confidence']*100)}%, "
        f"Chronological RMSE: +/-{sea_ice_data.get('uncertainty_rmse_pct', 5.0)}%)\n"
        f"Sector Mean Predicted Concentration (24h): {sea_ice_data['summary']['average_predicted_concentration_pct']}%\n"
        f"Grid Cells Evaluated: {sea_ice_data['summary']['total_points_evaluated']}"
    ))
    pdf.ln(3)

    # Section 4: Iceberg Intelligence
    pdf.set_font("Helvetica", "B", 11)
    pdf.set_text_color(16, 45, 67)
    pdf.cell(0, 7, "4. ICEBERG SURVEILLANCE & TRAJECTORY PREDICTION", ln=1)
    pdf.set_font("Helvetica", "", 9)
    pdf.set_text_color(30, 41, 59)
    top_ib = icebergs[0] if icebergs else {}
    pdf.multi_cell(0, 5, (
        f"Active Tracked Icebergs: {len(icebergs)} targets in operational sector\n"
        f"Primary Hazard: {top_ib.get('id', 'ICE-042')} ({top_ib.get('size_category', 'Large Tabular')}, {top_ib.get('length_m', 950)}m length)\n"
        f"Position: {top_ib.get('latitude', -64.4)}S, {top_ib.get('longitude', 10.9)}E | "
        f"Drift: {top_ib.get('velocity_knots', 1.15)} kts @ {top_ib.get('direction_deg', 272)} deg\n"
        "Trajectory Model: Physics-Informed Drift (Water Drag 0.85, Wind Drag 0.028, Coriolis -22 deg, Monte Carlo Ensemble)"
    ))
    pdf.ln(3)

    # Section 5: Multi-Objective Route Comparison
    pdf.set_font("Helvetica", "B", 11)
    pdf.set_text_color(16, 45, 67)
    pdf.cell(0, 7, "5. MULTI-OBJECTIVE ROUTE COMPARISON", ln=1)
    pdf.set_font("Helvetica", "B", 8)
    pdf.set_fill_color(224, 242, 254)
    pdf.cell(45, 6, "Route Name", 1, 0, "L", fill=True)
    pdf.cell(25, 6, "Distance", 1, 0, "C", fill=True)
    pdf.cell(25, 6, "ETA", 1, 0, "C", fill=True)
    pdf.cell(25, 6, "Fuel (MT)", 1, 0, "C", fill=True)
    pdf.cell(22, 6, "Risk (/100)", 1, 0, "C", fill=True)
    pdf.cell(48, 6, "Trade-Off Rationale", 1, 1, "L", fill=True)

    pdf.set_font("Helvetica", "", 8)
    for item in routes.get("comparison_summary", []):
        pdf.cell(45, 6, item["route"], 1, 0, "L")
        pdf.cell(25, 6, f"{item['distance_nm']} NM", 1, 0, "C")
        pdf.cell(25, 6, f"{item['eta_hours']} hrs", 1, 0, "C")
        pdf.cell(25, 6, f"{item['fuel_mt']} MT", 1, 0, "C")
        pdf.cell(22, 6, f"{item['risk_score']}", 1, 0, "C")
        pdf.cell(48, 6, item["trade_off"][:32], 1, 1, "L")
    pdf.ln(3)

    # Section 6: Data Sources & Model Limitations
    pdf.set_font("Helvetica", "B", 11)
    pdf.set_text_color(16, 45, 67)
    pdf.cell(0, 7, "6. DATA SOURCES & MODEL LIMITATIONS", ln=1)
    pdf.set_font("Helvetica", "", 8.5)
    pdf.set_text_color(30, 41, 59)
    ds_names = ", ".join([ds.name.split(" (")[0][:45] for ds in registry.list_datasets()])
    pdf.multi_cell(0, 4.5, (
        f"Referenced Schemas: {ds_names}.\n"
        "Limitations: DEMO mode uses synthetic spatio-temporal grids; Lindqvist (1989) assumes uniform level ice "
        "thickness and empirical hull friction (0.15); POLARIS RIO values require human verification of actual ice stages."
    ))
    pdf.ln(3)

    # Section 7: Research Prototype Disclaimer
    pdf.set_font("Helvetica", "B", 9.5)
    pdf.set_text_color(185, 28, 28)
    pdf.cell(0, 6, "RESEARCH & DECISION-SUPPORT PROTOTYPE DISCLAIMER", ln=1)
    pdf.set_font("Helvetica", "I", 8)
    pdf.set_text_color(82, 103, 122)
    pdf.multi_cell(0, 4.2, (
        "CRYOVANTA AI (Independent Project 04) is a research and hackathon decision-support prototype. "
        "It does not imply government approval or regulatory certification. Environmental predictions, iceberg drift "
        "projections, and candidate routes must not replace certified ECDIS systems, qualified ice navigators, or vessel master authorization."
    ))

    pdf.output(output_path)
    return output_path
