import json
import os
from datetime import datetime

import requests as http_requests
from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from email_sender import send_email
from pdf_generator import generate_pdf

load_dotenv()

app = FastAPI()

FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

WEATHER_CODES = {
    0: "Clear sky",
    1: "Partly cloudy",
    2: "Partly cloudy",
    3: "Partly cloudy",
    45: "Fog",
    48: "Fog",
    51: "Drizzle",
    53: "Drizzle",
    55: "Drizzle",
    61: "Rain",
    63: "Rain",
    65: "Rain",
    71: "Snow",
    73: "Snow",
    75: "Snow",
    95: "Thunderstorm",
}


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/api/weather")
def get_weather(lat: float, lng: float):
    try:
        resp = http_requests.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": lat,
                "longitude": lng,
                "current": "temperature_2m,weathercode,windspeed_10m",
                "temperature_unit": "celsius",
            },
            timeout=10,
        )
        resp.raise_for_status()
        data = resp.json()
        current = data["current"]
        code = current.get("weathercode", -1)
        return {
            "temperature": current["temperature_2m"],
            "conditions": WEATHER_CODES.get(code, "Overcast"),
            "windspeed": current["windspeed_10m"],
        }
    except Exception:
        return JSONResponse(
            status_code=502,
            content={"error": "Failed to fetch weather data"},
        )


@app.post("/api/submit")
async def submit_log(
    project_name: str = Form(...),
    date: str = Form(...),
    foreman_name: str = Form(...),
    gc_email: str = Form(...),
    foreman_email: str = Form(...),
    weather_temp: float = Form(...),
    weather_conditions: str = Form(...),
    weather_wind: float = Form(...),
    crew_count: int = Form(...),
    equipment: str = Form("[]"),
    equipment_other: str = Form(""),
    mix_design: str = Form(...),
    plant_name: str = Form(...),
    ticket_numbers: str = Form(""),
    tonnage_morning: float = Form(0),
    tonnage_afternoon: float = Form(0),
    area_covered: float = Form(0),
    lift_type: str = Form(...),
    trucking_used: str = Form("false"),
    trucking_company: str = Form(""),
    trucking_trucks: int = Form(0),
    trucking_loads: int = Form(0),
    compaction_tests: str = Form("false"),
    compaction_count: int = Form(0),
    compaction_result: str = Form(""),
    compaction_notes: str = Form(""),
    core_samples: str = Form("false"),
    delays: str = Form("false"),
    delay_reason: str = Form(""),
    delay_duration: float = Form(0),
    delay_notes: str = Form(""),
    incidents: str = Form("false"),
    incident_description: str = Form(""),
    incident_reported: str = Form("false"),
    general_notes: str = Form(""),
    photos: list[UploadFile] = File(default=[]),
):
    def to_bool(val: str) -> bool:
        return val.lower() in ("true", "1", "yes")

    try:
        equipment_list = json.loads(equipment)
    except (json.JSONDecodeError, TypeError):
        equipment_list = [equipment] if equipment else []

    data = {
        "project_name": project_name,
        "date": date,
        "foreman_name": foreman_name,
        "gc_email": gc_email,
        "foreman_email": foreman_email,
        "weather_temp": weather_temp,
        "weather_conditions": weather_conditions,
        "weather_wind": weather_wind,
        "crew_count": crew_count,
        "equipment": equipment_list,
        "equipment_other": equipment_other or None,
        "mix_design": mix_design,
        "plant_name": plant_name,
        "ticket_numbers": ticket_numbers,
        "tonnage_morning": tonnage_morning or None,
        "tonnage_afternoon": tonnage_afternoon or None,
        "area_covered": area_covered or None,
        "lift_type": lift_type,
        "trucking_used": to_bool(trucking_used),
        "trucking_company": trucking_company or None,
        "trucking_trucks": trucking_trucks or None,
        "trucking_loads": trucking_loads or None,
        "compaction_tests": to_bool(compaction_tests),
        "compaction_count": compaction_count or None,
        "compaction_result": compaction_result or None,
        "compaction_notes": compaction_notes or None,
        "core_samples": to_bool(core_samples),
        "delays": to_bool(delays),
        "delay_reason": delay_reason or None,
        "delay_duration": delay_duration or None,
        "delay_notes": delay_notes or None,
        "incidents": to_bool(incidents),
        "incident_description": incident_description or None,
        "incident_reported": to_bool(incident_reported),
        "general_notes": general_notes or None,
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M"),
    }

    pdf_bytes = generate_pdf(data)

    photo_attachments: list[tuple[str, bytes]] = []
    for photo in photos[:5]:
        content = await photo.read()
        photo_attachments.append((photo.filename or "photo.jpg", content))

    try:
        send_email(
            to=gc_email,
            subject=f"Daily Field Log — {project_name} — {date}",
            body=(
                f"Please find attached the daily field log for {project_name} "
                f"submitted by {foreman_name}."
            ),
            pdf_bytes=pdf_bytes,
            photos=photo_attachments,
        )

        send_email(
            to=foreman_email,
            subject=f"Your daily log has been submitted — {project_name}",
            body=(
                f"Your daily log for {project_name} on {date} has been submitted. "
                f"A copy is attached for your records."
            ),
            pdf_bytes=pdf_bytes,
            photos=photo_attachments,
        )
    except Exception as e:
        return JSONResponse(
            status_code=500,
            content={"success": False, "error": f"Email sending failed: {str(e)}"},
        )

    return {"success": True}
