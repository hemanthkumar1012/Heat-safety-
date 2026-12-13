from datetime import datetime, timezone
import os
import httpx

BASE_URL = os.getenv("OPEN_METEO_BASE_URL", "https://api.open-meteo.com/v1/forecast")


async def get_hourly_forecast(latitude: float, longitude: float) -> dict:
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "hourly": "temperature_2m,relative_humidity_2m,wind_speed_10m,shortwave_radiation",
        "forecast_days": 2,
        "timezone": "auto",
    }
    async with httpx.AsyncClient(timeout=12.0) as client:
        response = await client.get(BASE_URL, params=params)
        response.raise_for_status()
        payload = response.json()
    hourly = payload.get("hourly", {})
    times = hourly.get("time", [])
    rows = []
    for index, timestamp in enumerate(times[:24]):
        rows.append({
            "time": timestamp,
            "temperature_c": _at(hourly, "temperature_2m", index),
            "relative_humidity": _at(hourly, "relative_humidity_2m", index),
            "wind_speed_ms": round((_at(hourly, "wind_speed_10m", index) or 0) / 3.6, 2),
            "shortwave_radiation_w_m2": _at(hourly, "shortwave_radiation", index),
        })
    return {
        "source": "Open-Meteo",
        "retrieved_at": datetime.now(timezone.utc).isoformat(),
        "latitude": latitude,
        "longitude": longitude,
        "timezone": payload.get("timezone"),
        "hours": rows,
        "disclaimer": "Forecast-derived environmental context; not an on-site WBGT measurement.",
    }


def _at(data: dict, key: str, index: int):
    values = data.get(key, [])
    return values[index] if index < len(values) else None
