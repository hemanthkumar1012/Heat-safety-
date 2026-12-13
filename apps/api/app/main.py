import os
from copy import deepcopy
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
import httpx

from .guidance import get_guidance
from .models import AcknowledgeAlert, GuidanceRequest, ShiftPlanInput, UpdateProtectiveAction, WeatherInput, Site
from .risk import assess_heat_risk
from .weather import get_hourly_forecast

app = FastAPI(
    title="HeatSafe India API",
    version="0.1.0",
    description="Heat-safety decision-support prototype. Screening only—not WBGT or medical advice.",
)

origins = [item.strip() for item in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if item.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization"],
)

DEMO_SITES = [
    Site(id="site-punganur-01", name="Punganur Demonstration Worksite", district="Chittoor", latitude=13.3667, longitude=78.5667, work_type="agriculture", worker_count=28),
    Site(id="site-tirupati-01", name="Tirupati Demonstration Worksite", district="Tirupati", latitude=13.6288, longitude=79.4192, work_type="construction", worker_count=42),
    Site(id="site-chennai-01", name="Chennai Demonstration Worksite", district="Chennai", latitude=13.0827, longitude=80.2707, work_type="delivery", worker_count=35),
]

# In-memory prototype ledger. It deliberately makes state transitions visible in
# the demo; replace it with tenant-scoped Supabase writes before deployment.
DEMO_ALERTS = {
    "alert-punganur": {"id": "alert-punganur", "site_id": "site-punganur-01", "score": 68, "band": "high", "acknowledged": True, "acknowledged_by": "Demo supervisor", "actions": [
        {"id": "action-p1", "title": "Confirm drinking water availability", "status": "completed", "notes": "Water station checked."},
        {"id": "action-p2", "title": "Confirm shaded recovery area", "status": "in_progress", "notes": "Canopy inspection underway."},
        {"id": "action-p3", "title": "Brief field team on rest plan", "status": "open", "notes": None},
    ]},
    "alert-tirupati": {"id": "alert-tirupati", "site_id": "site-tirupati-01", "score": 47, "band": "elevated", "acknowledged": True, "acknowledged_by": "Demo supervisor", "actions": [
        {"id": "action-t1", "title": "Review concrete-pour timing", "status": "open", "notes": None},
    ]},
    "alert-chennai": {"id": "alert-chennai", "site_id": "site-chennai-01", "score": 81, "band": "critical", "acknowledged": False, "acknowledged_by": None, "actions": [
        {"id": "action-c1", "title": "Escalate to designated safety lead", "status": "open", "notes": None},
        {"id": "action-c2", "title": "Modify high-exposure delivery routes", "status": "open", "notes": None},
        {"id": "action-c3", "title": "Confirm water and recovery points", "status": "open", "notes": None},
        {"id": "action-c4", "title": "Communicate local-language guidance", "status": "open", "notes": None},
        {"id": "action-c5", "title": "Record supervisor review", "status": "open", "notes": None},
    ]},
}
DEMO_SHIFTS = [
    {"id": "shift-001", "worksite_id": "site-punganur-01", "starts_at": "2026-12-13T06:00", "ends_at": "2026-12-13T11:00", "workload": "heavy", "solar_exposure": "mixed", "note": "Harvest team", "status": "planned"},
    {"id": "shift-002", "worksite_id": "site-tirupati-01", "starts_at": "2026-12-13T07:00", "ends_at": "2026-12-13T12:00", "workload": "moderate", "solar_exposure": "direct_sun", "note": "Concrete crew", "status": "review"},
]
DEMO_NOTIFICATIONS: list[dict] = []


def _open_actions(alert: dict) -> int:
    return sum(action["status"] not in {"completed", "waived"} for action in alert["actions"])


def _alert(alert_id: str) -> dict:
    alert = DEMO_ALERTS.get(alert_id)
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    return alert


@app.get("/")
async def root():
    return {"service": "heatsafe-india-api", "version": app.version, "docs": "/docs"}


@app.get("/health")
async def health():
    return {"status": "ok", "service": "heatsafe-india-api", "mode": "prototype"}


@app.get("/api/v1/sites")
async def list_sites():
    return {"items": [site.model_dump() for site in DEMO_SITES], "demo": True}


@app.post("/api/v1/risk/assess")
async def risk_assess(payload: WeatherInput):
    return assess_heat_risk(payload).model_dump()


@app.get("/api/v1/weather/hourly")
async def hourly_weather(
    latitude: float = Query(13.3667, ge=-90, le=90),
    longitude: float = Query(78.5667, ge=-180, le=180),
):
    try:
        return await get_hourly_forecast(latitude, longitude)
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(status_code=502, detail="Weather provider unavailable; do not treat stale data as current.") from exc


@app.get("/api/v1/weather/risk-forecast")
async def risk_forecast(
    latitude: float = Query(13.3667, ge=-90, le=90),
    longitude: float = Query(78.5667, ge=-180, le=180),
    workload: str = Query("moderate", pattern="^(light|moderate|heavy)$"),
    solar_exposure: str = Query("mixed", pattern="^(shade|mixed|direct_sun)$"),
):
    forecast = await get_hourly_forecast(latitude, longitude)
    hours = []
    for hour in forecast["hours"]:
        if None in (hour["temperature_c"], hour["relative_humidity"], hour["wind_speed_ms"]):
            continue
        result = assess_heat_risk(WeatherInput(
            temperature_c=hour["temperature_c"], relative_humidity=hour["relative_humidity"], wind_speed_ms=hour["wind_speed_ms"],
            workload=workload, solar_exposure=solar_exposure,
        ))
        hours.append({"time": hour["time"], "temperature_c": hour["temperature_c"], "score": result.score, "band": result.band, "headline": result.headline})
    return {"hours": hours, "source": forecast["source"], "disclaimer": "Forecast-derived screening only; not measured WBGT or a safe-work clearance."}


@app.get("/api/v1/dashboard/summary")
async def dashboard_summary():
    # Demonstration data only. Replace with authenticated, tenant-scoped database queries.
    sample = [{"alert_id": alert["id"], "site_id": alert["site_id"], "score": alert["score"], "band": alert["band"], "open_actions": _open_actions(alert), "acknowledged": alert["acknowledged"]} for alert in DEMO_ALERTS.values()]
    return {
        "items": sample,
        "totals": {
            "worksites": len(DEMO_SITES),
            "workers_in_demo": sum(site.worker_count for site in DEMO_SITES),
            "unacknowledged_alerts": sum(1 for item in sample if not item["acknowledged"]),
            "open_actions": sum(item["open_actions"] for item in sample),
        },
        "demo": True,
    }


@app.get("/api/v1/alerts")
async def list_alerts():
    """Return the action ledger for the demonstration workspace."""
    return {"items": deepcopy(list(DEMO_ALERTS.values())), "demo": True, "disclaimer": "In-memory demonstration data; it resets when the API restarts."}


@app.post("/api/v1/alerts/{alert_id}/acknowledge")
async def acknowledge_alert(alert_id: str, payload: AcknowledgeAlert):
    alert = _alert(alert_id)
    alert["acknowledged"] = True
    alert["acknowledged_by"] = payload.acknowledged_by
    return deepcopy(alert)


@app.patch("/api/v1/alerts/{alert_id}/actions/{action_id}")
async def update_protective_action(alert_id: str, action_id: str, payload: UpdateProtectiveAction):
    alert = _alert(alert_id)
    action = next((item for item in alert["actions"] if item["id"] == action_id), None)
    if not action:
        raise HTTPException(status_code=404, detail="Protective action not found")
    action["status"] = payload.status
    action["notes"] = payload.notes
    return deepcopy(alert)


@app.post("/api/v1/guidance")
async def worker_guidance(payload: GuidanceRequest):
    return get_guidance(payload.language, payload.band)


@app.get("/api/v1/shifts")
async def list_shifts():
    return {"items": deepcopy(DEMO_SHIFTS), "demo": True}


@app.post("/api/v1/shifts", status_code=201)
async def create_shift(payload: ShiftPlanInput):
    if not any(site.id == payload.worksite_id for site in DEMO_SITES):
        raise HTTPException(status_code=404, detail="Worksite not found")
    shift = {"id": f"shift-{len(DEMO_SHIFTS) + 1:03d}", **payload.model_dump(), "status": "planned"}
    DEMO_SHIFTS.append(shift)
    return deepcopy(shift)


@app.post("/api/v1/alerts/{alert_id}/notify")
async def notify_team(alert_id: str):
    alert = _alert(alert_id)
    notification = {"id": f"notice-{len(DEMO_NOTIFICATIONS) + 1:03d}", "alert_id": alert_id, "site_id": alert["site_id"], "channel": "demo", "status": "queued"}
    DEMO_NOTIFICATIONS.append(notification)
    return {"notification": notification, "disclaimer": "Demonstration delivery event only. Configure a consented push or SMS provider before production."}
