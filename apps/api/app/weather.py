from datetime import datetime, timezone
import httpx
from .core.config import get_settings


async def get_hourly_forecast(latitude: float, longitude: float) -> dict:
    settings = get_settings()
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "hourly": "temperature_2m,relative_humidity_2m,wind_speed_10m,shortwave_radiation",
        "forecast_days": 2,
        "timezone": "auto",
    }
    async with httpx.AsyncClient(timeout=settings.weather_timeout_seconds) as client:
        response = await client.get(settings.open_meteo_base_url, params=params)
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
            "wind_speed_ms": _wind_kmh_to_ms(_at(hourly, "wind_speed_10m", index)),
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


def _wind_kmh_to_ms(value: float | None) -> float | None:
    """Convert provider km/h to m/s without inventing a value for missing data."""
    return None if value is None else round(value / 3.6, 2)
