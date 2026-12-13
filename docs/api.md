# API reference

Base URL: `http://localhost:8000`

- `GET /` — service metadata.
- `GET /health` — health probe.
- `GET /api/v1/sites` — demonstration worksites.
- `POST /api/v1/risk/assess` — assess the transparent screening heuristic.
- `GET /api/v1/weather/hourly?latitude=13.3667&longitude=78.5667` — hourly forecast from Open-Meteo.
- `GET /api/v1/dashboard/summary` — illustrative supervisor summary.

## Example risk request
```json
{
  "temperature_c": 36,
  "relative_humidity": 72,
  "wind_speed_ms": 1.1,
  "solar_exposure": "direct_sun",
  "workload": "heavy",
  "acclimatization": "unknown"
}
```

The API currently runs in prototype mode: dashboard/site/action data are static examples. Only the weather endpoint retrieves live external forecast data. Production routes require authentication, tenant scoping, validation, rate limiting, audit logging and persistent writes.
