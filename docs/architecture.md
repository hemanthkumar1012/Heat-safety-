# Architecture

## Product surfaces

1. Worker PWA: current/forecast risk, simple actions, language selection, self-reported symptoms and emergency guidance.
2. Supervisor console: site overview, shift planning, action checklist, acknowledgement events and aggregated status.
3. API: FastAPI application factory, versioned transport router, weather adapter, environmental screening model, service layer, repository port and request-context middleware.
4. Database: organisations, worksites, worker profiles, shifts, forecasts, alerts and action events.

## Data flow

```text
Open-Meteo forecast ─┐
                     ├─> FastAPI ingestion ─> heat screening engine
Optional site sensor ┘                              │
                                                    ├─> Worker PWA
Worksite + task context ─────────────────────────────┤
                                                    └─> Supervisor console
                                                            │
                                                 acknowledgement/action log
                                                            │
                                                    PostgreSQL / Supabase
```

Forecast data is external and may be incomplete. If measured site data exists, store it separately with its measurement method, timestamp, sensor identity and quality flags. Never silently substitute forecast estimates for WBGT measurements.

## Trust boundaries

- Browser clients are untrusted; all production writes must be authorised server-side.
- Supabase service-role keys must never be exposed to browser code.
- The demo API returns demonstration data only; production mode requires authentication and persistence.
- Avoid persistent individual location histories. Worksite-level context should be preferred.
- AI text generation may explain approved policy content but must not set thresholds, diagnose illness or override rule-engine decisions.

## Backend layers

```text
api/routes  →  services  →  repositories
     │              │             │
 HTTP/Pydantic   use cases     demo adapter today
     │                            Supabase adapter in production
core/config + request-ID middleware apply across all routes
```

The current `DemoRepository` keeps the product runnable without cloud credentials. It is deliberately the sole stateful adapter: production integration replaces it in the application factory with a tenant-scoped Supabase implementation, without changing API routes or business use-cases. Every response carries `X-Request-ID` and `X-Response-Time-Ms` for tracing and support.

## Deployment shape

- Web: Vercel or any Node-compatible host.
- API: Render, Fly.io, or another ASGI host.
- Data: Supabase PostgreSQL with RLS enabled.
- Monitoring: structured logs, request IDs, error tracking and uptime alerts.
