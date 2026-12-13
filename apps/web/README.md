# HeatSafe Web

Next.js 14 worker PWA and supervisor prototype.

```bash
npm install
npm run dev
```

Set `NEXT_PUBLIC_API_URL` to the FastAPI base URL. If the API is unavailable, the UI uses explicitly labelled demonstration records. Weather is shown only when the weather endpoint responds.

Before public deployment, configure an HTTPS API URL, authentication and production data policies. Never place Supabase service-role credentials in `NEXT_PUBLIC_*` variables.
