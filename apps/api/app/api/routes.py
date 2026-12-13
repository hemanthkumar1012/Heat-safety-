import httpx
from fastapi import APIRouter, HTTPException, Query
from ..guidance import get_guidance
from ..models import AcknowledgeAlert, GuidanceRequest, ShiftPlanInput, UpdateProtectiveAction, WeatherInput
from ..risk import assess_heat_risk
from ..weather import get_hourly_forecast


def build_router(repository, dashboard_service) -> APIRouter:
    router = APIRouter()

    @router.get("/sites")
    async def list_sites(): return {"items": repository.list_sites(), "demo": True}

    @router.post("/risk/assess")
    async def risk_assess(payload: WeatherInput): return assess_heat_risk(payload).model_dump()

    @router.get("/weather/hourly")
    async def hourly_weather(latitude: float = Query(13.3667, ge=-90, le=90), longitude: float = Query(78.5667, ge=-180, le=180)):
        try: return await get_hourly_forecast(latitude, longitude)
        except (httpx.HTTPError, ValueError) as exc: raise HTTPException(status_code=502, detail="Weather provider unavailable; do not treat stale data as current.") from exc

    @router.get("/weather/risk-forecast")
    async def risk_forecast(latitude: float = Query(13.3667, ge=-90, le=90), longitude: float = Query(78.5667, ge=-180, le=180), workload: str = Query("moderate", pattern="^(light|moderate|heavy)$"), solar_exposure: str = Query("mixed", pattern="^(shade|mixed|direct_sun)$")):
        try: forecast = await get_hourly_forecast(latitude, longitude)
        except (httpx.HTTPError, ValueError) as exc: raise HTTPException(status_code=502, detail="Weather provider unavailable; do not treat stale data as current.") from exc
        hours = []
        for hour in forecast["hours"]:
            if None in (hour["temperature_c"], hour["relative_humidity"], hour["wind_speed_ms"]): continue
            result = assess_heat_risk(WeatherInput(temperature_c=hour["temperature_c"], relative_humidity=hour["relative_humidity"], wind_speed_ms=hour["wind_speed_ms"], workload=workload, solar_exposure=solar_exposure))
            hours.append({"time": hour["time"], "temperature_c": hour["temperature_c"], "score": result.score, "band": result.band, "headline": result.headline})
        return {"hours": hours, "source": forecast["source"], "disclaimer": "Forecast-derived screening only; not measured WBGT or a safe-work clearance."}

    @router.get("/dashboard/summary")
    async def dashboard_summary(): return dashboard_service.summary()

    @router.get("/alerts")
    async def list_alerts(): return {"items": repository.list_alerts(), "demo": True, "disclaimer": "In-memory demonstration data; it resets when the API restarts."}

    @router.post("/alerts/{alert_id}/acknowledge")
    async def acknowledge_alert(alert_id: str, payload: AcknowledgeAlert): return repository.acknowledge(alert_id, payload.acknowledged_by)

    @router.patch("/alerts/{alert_id}/actions/{action_id}")
    async def update_protective_action(alert_id: str, action_id: str, payload: UpdateProtectiveAction): return repository.update_action(alert_id, action_id, payload.status, payload.notes)

    @router.post("/alerts/{alert_id}/notify")
    async def notify_team(alert_id: str): return {"notification": repository.queue_notification(alert_id), "disclaimer": "Demonstration delivery event only. Configure a consented push or SMS provider before production."}

    @router.post("/guidance")
    async def worker_guidance(payload: GuidanceRequest): return get_guidance(payload.language, payload.band)

    @router.get("/shifts")
    async def list_shifts(): return {"items": repository.list_shifts(), "demo": True}

    @router.post("/shifts", status_code=201)
    async def create_shift(payload: ShiftPlanInput): return repository.create_shift(payload.model_dump())

    return router
