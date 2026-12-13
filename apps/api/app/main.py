import os
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
import httpx

from .models import WeatherInput, Site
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


@app.get("/api/v1/dashboard/summary")
async def dashboard_summary():
    # Demonstration data only. Replace with authenticated, tenant-scoped database queries.
    sample = [
        {"site_id": DEMO_SITES[0].id, "score": 68, "band": "high", "open_actions": 3, "acknowledged": True},
        {"site_id": DEMO_SITES[1].id, "score": 47, "band": "elevated", "open_actions": 1, "acknowledged": True},
        {"site_id": DEMO_SITES[2].id, "score": 81, "band": "critical", "open_actions": 5, "acknowledged": False},
    ]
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
