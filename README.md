# HeatSafe India

**Operational heat-safety intelligence for outdoor workers.**

HeatSafe connects weather observations and forecasts to practical workplace actions for construction, agriculture, delivery, sanitation, and other outdoor work.

> Safety note: HeatSafe is a decision-support prototype, not a medical device or a substitute for a measured WBGT instrument, occupational-hygiene assessment, emergency services, or applicable workplace rules. Its initial heat-risk score is a transparent screening heuristic—not a validated WBGT measurement or a declaration that work is safe.

## Monorepo

- `apps/web` — Next.js worker PWA and supervisor console.
- `apps/api` — Python FastAPI service, weather adapter, risk engine, alerts and worksite endpoints.
- `supabase/migrations` — PostgreSQL schema with RLS policies.
- `docs` — architecture, risk methodology, field pilot and privacy notes.

## Quick start

### API

```bash
cd apps/api
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

API docs: http://localhost:8000/docs

### Web

```bash
cd apps/web
npm install
npm run dev
```

Open http://localhost:3000. The web application uses demo mode by default and reads the API base URL from `NEXT_PUBLIC_API_URL` (default: `http://localhost:8000`).

## Key capabilities in this release

- Mobile-first worker view with plain-language safety guidance.
- Supervisor overview with site risk, worker groups, action checklist and acknowledgement tracking.
- Hourly weather forecast integration through Open-Meteo.
- Transparent heat screening model using air temperature, relative humidity, wind, solar exposure, workload and acclimatization context.
- Clear distinction between forecast-derived estimates and on-site WBGT measurements.
- Telugu, Hindi and English guidance content scaffold.
- API tests and Supabase schema starter.
- Privacy-conscious data model; no continuous worker tracking.

## Configuration

API:
- `OPEN_METEO_BASE_URL` (optional; defaults to Open-Meteo forecast endpoint)
- `CORS_ORIGINS` (comma-separated origins; defaults to localhost:3000)

Web:
- `NEXT_PUBLIC_API_URL` (defaults to `http://localhost:8000`)

No API key is required for the Open-Meteo forecast endpoint used by this prototype. Review the provider's terms and attribution requirements before production use.

## Risk methodology

See [docs/risk-methodology.md](docs/risk-methodology.md). The score is a prioritisation aid based on environmental conditions and work context. It must not be interpreted as WBGT, an individual medical risk prediction, or a safe-work clearance. Production deployment requires local occupational-health review, measured validation, and configuration against applicable regulations.

## Development status

This repository starts as an implementation prototype. Weather forecasts, simulated sites and illustrative action records must be labelled as such. Before any real-world deployment, configure authentication, production database credentials, validated risk thresholds, monitoring, incident escalation and a supervised field pilot.

## License

MIT — see [LICENSE](LICENSE).
