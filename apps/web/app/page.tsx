"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity, AlertCircle, AlertTriangle, ArrowDownRight, ArrowUpRight,
  Bell, Bike, Building2, CalendarDays, Check, CheckCircle2, ChevronDown,
  Clock3, CloudSun, Droplets, Gauge, HardHat, Leaf, MapPin, Plus,
  RefreshCw, Send, ShieldAlert, ShieldCheck, Sprout, Sun, ThermometerSun,
  Users, Wind, X
} from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
type Site = { id: string; name: string; district: string; latitude: number; longitude: number; work_type: string; worker_count: number };
type ActionStatus = "open" | "in_progress" | "completed" | "waived";
type ProtectiveAction = { id: string; title: string; status: ActionStatus; notes: string | null };
type Alert = { id: string; site_id: string; score: number; band: string; acknowledged: boolean; acknowledged_by: string | null; actions: ProtectiveAction[] };
type WeatherHour = { time: string; temperature_c: number | null; relative_humidity: number | null; wind_speed_ms: number | null; shortwave_radiation_w_m2?: number | null };
type Weather = { hours: WeatherHour[]; source: string; timezone?: string; disclaimer?: string };
type ForecastHour = { time: string; temperature_c: number; score: number; band: string; headline: string };
type RiskForecast = { hours: ForecastHour[]; source: string; disclaimer: string };
type Shift = { id: string; worksite_id: string; starts_at: string; ends_at: string; workload: string; solar_exposure: string; note: string | null; status: string };
type View = "overview" | "worker" | "shifts";
type Language = "en" | "te" | "hi";

const fallbackSites: Site[] = [
  { id: "site-punganur-01", name: "Punganur Demonstration Worksite", district: "Chittoor", latitude: 13.3667, longitude: 78.5667, work_type: "agriculture", worker_count: 28 },
  { id: "site-tirupati-01", name: "Tirupati Demonstration Worksite", district: "Tirupati", latitude: 13.6288, longitude: 79.4192, work_type: "construction", worker_count: 42 },
  { id: "site-chennai-01", name: "Chennai Demonstration Worksite", district: "Chennai", latitude: 13.0827, longitude: 80.2707, work_type: "delivery", worker_count: 35 }
];

const fallbackAlerts: Alert[] = [
  { id: "alert-punganur", site_id: "site-punganur-01", score: 68, band: "high", acknowledged: true, acknowledged_by: "Demo supervisor", actions: [
    { id: "action-p1", title: "Confirm drinking water availability", status: "completed", notes: "Water station checked." },
    { id: "action-p2", title: "Confirm shaded recovery area", status: "in_progress", notes: "Canopy inspection underway." },
    { id: "action-p3", title: "Brief field team on rest plan", status: "open", notes: null }
  ]},
  { id: "alert-tirupati", site_id: "site-tirupati-01", score: 47, band: "elevated", acknowledged: true, acknowledged_by: "Demo supervisor", actions: [
    { id: "action-t1", title: "Review concrete-pour timing", status: "open", notes: null }
  ]},
  { id: "alert-chennai", site_id: "site-chennai-01", score: 81, band: "critical", acknowledged: false, acknowledged_by: null, actions: [
    { id: "action-c1", title: "Escalate to designated safety lead", status: "open", notes: null },
    { id: "action-c2", title: "Modify high-exposure delivery routes", status: "open", notes: null },
    { id: "action-c3", title: "Confirm water and recovery points", status: "open", notes: null },
    { id: "action-c4", title: "Communicate local-language guidance", status: "open", notes: null },
    { id: "action-c5", title: "Record supervisor review", status: "open", notes: null }
  ]}
];

const guideCopy = {
  en: {
    water: "Keep drinking water close and drink regularly. Do not wait until you feel thirsty.",
    shade: "Use the designated shaded or cooled recovery area during planned breaks.",
    workload: "Tell your supervisor if the task feels unusually difficult. Follow the agreed rest plan.",
    symptoms: "Stop work, tell someone immediately and follow the site emergency procedure. Serious symptoms need urgent medical care."
  },
  te: {
    water: "తాగునీటిని దగ్గర ఉంచుకుని క్రమం తప్పకుండా తాగండి. దాహం వేసే వరకు వేచి ఉండకండి.",
    shade: "నిర్ణయించిన విరామ సమయంలో నీడ లేదా చల్లని విశ్రాంతి ప్రదేశాన్ని ఉపయోగించండి.",
    workload: "పని అసాధారణంగా కష్టంగా అనిపిస్తే సూపర్వైజర్‌కు చెప్పండి. విశ్రాంతి ప్రణాళికను పాటించండి.",
    symptoms: "పని ఆపి వెంటనే ఎవరికైనా తెలియజేయండి. తీవ్రమైన లక్షణాలకు తక్షణ వైద్య సహాయం అవసరం."
  },
  hi: {
    water: "पानी पास रखें और नियमित रूप से पिएँ। प्यास लगने तक प्रतीक्षा न करें।",
    shade: "निर्धारित विराम के दौरान छायादार या ठंडी आराम की जगह का उपयोग करें।",
    workload: "काम असामान्य रूप से कठिन लगे तो सुपरवाइज़र को बताएँ और विश्राम योजना का पालन करें।",
    symptoms: "काम रोकें और तुरंत किसी को बताएँ। गंभीर लक्षणों में तत्काल चिकित्सा सहायता लें।"
  }
};

const BAND_LABELS: Record<string, string> = { critical: "Critical", high: "High attention", elevated: "Elevated", routine: "Routine" };
const bandLabel = (band: string) => BAND_LABELS[band] || band;
const openActions = (alert: Alert) => alert.actions.filter((action) => action.status !== "completed" && action.status !== "waived").length;
const siteIcon = (work: string) => {
  if (work === "agriculture") return <Sprout size={16} />;
  if (work === "construction") return <HardHat size={16} />;
  if (work === "delivery") return <Bike size={16} />;
  return <Building2 size={16} />;
};
const formatTime = (value?: string) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
};
const formatShiftTime = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
};
const scoreTone = (band: string) => band === "critical" || band === "high" ? "hot" : band === "elevated" ? "warm" : "cool";

function MetricCard({ icon, label, value, detail, trend }: {
  icon: React.ReactNode; label: string; value: string | number; detail: string; trend?: "up" | "down";
}) {
  return <article className="metric-card">
    <div className="metric-card-top"><span className="metric-icon">{icon}</span>{trend && <span className={"trend " + trend}>{trend === "up" ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{trend === "up" ? "Needs attention" : "Improving"}</span>}</div>
    <div className="metric-label">{label}</div>
    <div className="metric-value">{value}</div>
    <div className="metric-detail">{detail}</div>
  </article>;
}

function SectionTitle({ eyebrow, title, detail, action }: {
  eyebrow?: string; title: string; detail?: string; action?: React.ReactNode;
}) {
  return <div className="section-title">
    <div>{eyebrow && <div className="section-eyebrow">{eyebrow}</div>}<h2>{title}</h2>{detail && <p>{detail}</p>}</div>
    {action}
  </div>;
}

export default function Home() {
  const [view, setView] = useState<View>("overview");
  const [language, setLanguage] = useState<Language>("en");
  const [sites, setSites] = useState<Site[]>(fallbackSites);
  const [alerts, setAlerts] = useState<Alert[]>(fallbackAlerts);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [weather, setWeather] = useState<Weather | null>(null);
  const [forecast, setForecast] = useState<RiskForecast | null>(null);
  const [selected, setSelected] = useState("alert-chennai");
  const [status, setStatus] = useState("Demo workspace · connect the API for live weather");
  const [loading, setLoading] = useState(false);
  const [apiReady, setApiReady] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [guidance, setGuidance] = useState("Your safety comes first. Follow your worksite safety plan.");
  const [shiftFormOpen, setShiftFormOpen] = useState(false);
  const [shiftDraft, setShiftDraft] = useState({
    worksite_id: fallbackSites[0].id,
    starts_at: "2026-12-14T06:00",
    ends_at: "2026-12-14T10:00",
    workload: "moderate",
    solar_exposure: "mixed",
    note: ""
  });

  const selectedAlert = useMemo(() => alerts.find((alert) => alert.id === selected) || alerts[0], [alerts, selected]);
  const selectedSite = useMemo(() => sites.find((site) => site.id === selectedAlert?.site_id), [sites, selectedAlert]);
  const totals = useMemo(() => ({
    workers: sites.reduce((sum, site) => sum + site.worker_count, 0),
    unacknowledged: alerts.filter((alert) => !alert.acknowledged).length,
    open: alerts.reduce((sum, alert) => sum + openActions(alert), 0),
    critical: alerts.filter((alert) => alert.band === "critical" || alert.band === "high").length
  }), [sites, alerts]);
  const highestRisk = useMemo(() => alerts.reduce<Alert | null>((highest, item) => !highest || item.score > highest.score ? item : highest, null), [alerts]);
  const topHour = weather?.hours?.find((hour) => new Date(hour.time).getTime() >= Date.now()) || weather?.hours?.[0];
  const peakTemperature = weather?.hours?.reduce((max, item) => item.temperature_c == null ? max : Math.max(max, item.temperature_c), 0) || null;
  const copy = guideCopy[language];

  async function requestJson(path: string, init?: RequestInit) {
    const response = await fetch(API + path, { ...init, signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error("Request failed: " + response.status);
    return response.json();
  }

  async function loadWorkspace() {
    setLoading(true);
    try {
      const [siteData, alertData, shiftData] = await Promise.all([
        requestJson("/api/v1/sites"), requestJson("/api/v1/alerts"), requestJson("/api/v1/shifts")
      ]);
      setApiReady(true);
      setSites(siteData.items || fallbackSites);
      setAlerts(alertData.items || fallbackAlerts);
      setShifts(shiftData.items || []);
      setSelected((current) => (alertData.items || []).some((item: Alert) => item.id === current) ? current : (alertData.items || [])[0]?.id || "");
      const siteForWeather = (siteData.items || fallbackSites)[0] || fallbackSites[0];
      const params = "?latitude=" + siteForWeather.latitude + "&longitude=" + siteForWeather.longitude;
      const [weatherData, forecastData] = await Promise.all([
        requestJson("/api/v1/weather/hourly" + params).catch(() => null),
        requestJson("/api/v1/weather/risk-forecast" + params + "&workload=heavy&solar_exposure=direct_sun").catch(() => null)
      ]);
      setWeather(weatherData);
      setForecast(forecastData);
      setStatus("Connected · demonstration ledger · Open-Meteo forecast " + (weatherData ? "available" : "unavailable"));
    } catch {
      setApiReady(false);
      setSites(fallbackSites);
      setAlerts(fallbackAlerts);
      setStatus("Demo mode · API unavailable · actions are disabled until the API is running");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadWorkspace(); }, []);

  useEffect(() => {
    if (!selectedAlert) return;
    requestJson("/api/v1/guidance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language, band: selectedAlert.band })
    }).then((data) => setGuidance(data.message)).catch(() => {
      setGuidance("Follow your worksite safety plan. Keep water accessible, take planned recovery breaks and report symptoms immediately.");
    });
  }, [language, selectedAlert?.id, selectedAlert?.band]);

  async function acknowledge() {
    if (!selectedAlert || !apiReady) return;
    setBusy("ack");
    try {
      const updated = await requestJson("/api/v1/alerts/" + selectedAlert.id + "/acknowledge", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acknowledged_by: "Demo supervisor" })
      });
      setAlerts((items) => items.map((item) => item.id === updated.id ? updated : item));
      setStatus("Safety review acknowledged in the demo ledger.");
    } catch { setStatus("Could not record acknowledgement. Check the API connection."); }
    finally { setBusy(null); }
  }

  async function updateAction(action: ProtectiveAction, actionStatus: ActionStatus) {
    if (!selectedAlert || !apiReady) return;
    setBusy(action.id);
    try {
      const updated = await requestJson("/api/v1/alerts/" + selectedAlert.id + "/actions/" + action.id, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: actionStatus, notes: actionStatus === "completed" ? "Completed in supervisor console." : action.notes })
      });
      setAlerts((items) => items.map((item) => item.id === updated.id ? updated : item));
      setStatus("Protective action updated.");
    } catch { setStatus("Could not update the action. Check the API connection."); }
    finally { setBusy(null); }
  }

  async function notifyTeam() {
    if (!selectedAlert || !apiReady) return;
    setBusy("notify");
    try {
      await requestJson("/api/v1/alerts/" + selectedAlert.id + "/notify", { method: "POST" });
      setStatus("Demo notification queued. No SMS or push message has been sent.");
    } catch { setStatus("Could not queue notification. Check the API connection."); }
    finally { setBusy(null); }
  }

  async function createShift(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!apiReady) {
      setStatus("Start the API before creating a shift. Demo fallback records are read-only.");
      return;
    }
    const start = new Date(shiftDraft.starts_at);
    const end = new Date(shiftDraft.ends_at);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      setStatus("Choose a valid shift window. End time must be after start time.");
      return;
    }
    setBusy("shift");
    try {
      const created = await requestJson("/api/v1/shifts", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...shiftDraft, starts_at: start.toISOString(), ends_at: end.toISOString() })
      });
      setShifts((items) => [...items, created]);
      setShiftFormOpen(false);
      setStatus("Shift added to the in-memory demonstration planner.");
    } catch { setStatus("Could not create shift. Check that the API is running."); }
    finally { setBusy(null); }
  }

  const navItems: Array<{ id: View; label: string; icon: React.ReactNode }> = [
    { id: "overview", label: "Overview", icon: <Activity size={17} /> },
    { id: "worker", label: "Worker experience", icon: <ShieldCheck size={17} /> },
    { id: "shifts", label: "Shift planner", icon: <CalendarDays size={17} /> }
  ];

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand-lockup"><div className="brand-symbol"><Leaf size={21} strokeWidth={2.2} /></div><div><div className="brand-word">heatsafe<span>.</span></div><div className="brand-caption">INDIA · WORKER PROTECTION</div></div></div>
      <div className="workspace-switch"><div className="workspace-avatar">HS</div><div className="workspace-copy"><strong>Field operations</strong><span>South India pilot</span></div><ChevronDown size={15} /></div>
      <div className="nav-group"><div className="nav-heading">WORKSPACE</div>
        {navItems.map((item) => <button key={item.id} className={"nav-link " + (view === item.id ? "active" : "")} onClick={() => setView(item.id)}>
          <span className="nav-icon">{item.icon}</span><span>{item.label}</span>{view === item.id && <span className="nav-active-mark" />}
        </button>)}
      </div>
      <div className="sidebar-divider" />
      <div className="nav-group"><div className="nav-heading">MONITORING</div>
        <button className="nav-link" onClick={() => { setView("overview"); document.getElementById("risk-sites")?.scrollIntoView({ behavior: "smooth" }); }}><span className="nav-icon"><MapPin size={17} /></span><span>Worksites</span><span className="nav-count">{sites.length}</span></button>
        <button className="nav-link" onClick={() => { setView("overview"); document.getElementById("action-center")?.scrollIntoView({ behavior: "smooth" }); }}><span className="nav-icon"><Bell size={17} /></span><span>Alerts & actions</span>{totals.unacknowledged > 0 && <span className="nav-count alert-count">{totals.unacknowledged}</span>}</button>
      </div>
      <div className="sidebar-spacer" />
      <div className="sidebar-safety-card"><div className="safety-card-icon"><ShieldCheck size={17} /></div><strong>People before productivity.</strong><p>HeatSafe helps teams turn environmental warnings into protective action.</p><span>BUILT FOR OUTDOOR WORK</span></div>
      <div className="sidebar-profile"><div className="profile-avatar">HS</div><div className="profile-copy"><strong>HeatSafe Admin</strong><span>Demo workspace</span></div><button aria-label="Profile options"><ChevronDown size={15} /></button></div>
    </aside>

    <main className="main-content">
      <header className="topbar">
        <div className="breadcrumb"><span>HeatSafe</span><span className="crumb-slash">/</span><strong>{view === "overview" ? "Overview" : view === "worker" ? "Worker experience" : "Shift planner"}</strong></div>
        <div className="topbar-right">
          <div className="date-stamp"><CalendarDays size={14} /><span>{new Date().toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", month: "short", day: "numeric" })}</span></div>
          <div className="topbar-divider" />
          <label className="language-select"><span>Language</span><select value={language} onChange={(event) => setLanguage(event.target.value as Language)} aria-label="Select language"><option value="en">English</option><option value="te">తెలుగు</option><option value="hi">हिन्दी</option></select><ChevronDown size={13} /></label>
          <button className={"top-icon-button " + (loading ? "spinning" : "")} onClick={loadWorkspace} aria-label="Refresh dashboard" disabled={loading}><RefreshCw size={16} /></button>
          <button className="notification-button" onClick={() => { setView("overview"); document.getElementById("action-center")?.scrollIntoView({ behavior: "smooth" }); }} aria-label="View alerts"><Bell size={17} /><span /></button>
          <div className="top-avatar">HS</div>
        </div>
      </header>

      {view === "overview" && <div className="page-content">
        <div className="page-heading-row"><div><div className="overline">FIELD INTELLIGENCE <span className="overline-dot" /> SOUTH INDIA</div><h1>Field operations. <span>People come first.</span></h1><p className="page-subtitle">A clear view of heat exposure, worksite readiness and the actions that matter today.</p></div>
          <div className="heading-actions"><span className={"connection-pill " + (status.startsWith("Connected") ? "connected" : "")}><span />{status.startsWith("Connected") ? "API connected" : "Demo environment"}</span><button className="button button-outline" onClick={loadWorkspace} disabled={loading}><RefreshCw size={14} /> Refresh data</button></div>
        </div>

        <section className="hero-panel">
          <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
          <div className="hero-content">
            <div className="hero-kicker"><span className="live-dot" /> FIELD OPERATIONS <span className="hero-kicker-sep">/</span> {weather ? "WEATHER FORECAST CONNECTED" : "WEATHER DATA PENDING"}</div>
            <h2>Make the next shift<br /><em>safer by design.</em></h2>
            <p>Turn changing weather conditions into clear, worksite-specific decisions. Give supervisors the context to act before exposure peaks.</p>
            <div className="hero-pills"><span><CloudSun size={14} /> Hourly forecast</span><span><ShieldCheck size={14} /> Action tracking</span><span><Users size={14} /> Worker-first</span></div>
          </div>
          <div className="hero-risk-card">
            <div className="hero-risk-top"><span>HIGHEST DEMONSTRATION SCORE</span><span className="risk-live-indicator demo-indicator"><i /> DEMO</span></div>
            <div className="risk-gauge-row">
              <div className={"risk-gauge " + scoreTone(highestRisk?.band || "routine")} style={{ "--score": (highestRisk?.score || 0) + "%" } as React.CSSProperties}><div className="gauge-inner"><strong>{highestRisk?.score ?? "—"}</strong><span>/ 100</span></div></div>
              <div className="gauge-copy"><span className={"risk-tag " + scoreTone(highestRisk?.band || "routine")}>{bandLabel(highestRisk?.band || "routine")}</span><strong>{sites.find((site) => site.id === highestRisk?.site_id)?.name?.replace(" Demonstration Worksite", "") || "No worksite selected"}</strong><small>Priority review recommended</small></div>
            </div>
            <div className="hero-risk-foot"><AlertTriangle size={14} /><span>Review task timing, water access and recovery arrangements.</span></div>
          </div>
        </section>

        <section className="metrics-grid">
          <MetricCard icon={<MapPin size={17} />} label="Worksites monitored" value={sites.length} detail="Across the pilot region" />
          <MetricCard icon={<Users size={17} />} label="People in demo teams" value={totals.workers} detail="Illustrative worker count" />
          <MetricCard icon={<AlertCircle size={17} />} label="Awaiting acknowledgement" value={totals.unacknowledged} detail="Supervisor review needed" trend={totals.unacknowledged ? "up" : undefined} />
          <MetricCard icon={<CheckCircle2 size={17} />} label="Open protective actions" value={totals.open} detail="Items not yet closed" />
        </section>

        <div className="dashboard-grid">
          <div className="dashboard-primary">
            <section id="risk-sites" className="surface-card worksite-card">
              <SectionTitle eyebrow="REGIONAL MONITORING" title="Worksite risk overview" detail="Select a worksite to inspect its safety actions." action={<button className="text-action" onClick={() => setView("shifts")}>View shifts <ArrowUpRight size={14} /></button>} />
              <div className="worksite-list">{alerts.map((alert) => {
                const site = sites.find((item) => item.id === alert.site_id);
                const active = selected === alert.id;
                return <button key={alert.id} className={"worksite-row " + (active ? "selected" : "")} onClick={() => setSelected(alert.id)}>
                  <span className={"worksite-type-icon " + scoreTone(alert.band)}>{siteIcon(site?.work_type || "other")}</span>
                  <span className="worksite-main"><strong>{site?.name?.replace(" Demonstration Worksite", "") || alert.site_id}</strong><small><MapPin size={11} /> {site?.district || "India"} district <i /> {site?.work_type || "Outdoor work"}</small></span>
                  <span className="worksite-progress-wrap"><span className="worksite-progress-label">{openActions(alert)} actions open</span><span className="worksite-progress"><i style={{ width: Math.max(8, 100 - openActions(alert) * 16) + "%" }} /></span></span>
                  <span className={"worksite-score " + scoreTone(alert.band)}><strong>{alert.score}</strong><small>{bandLabel(alert.band)}</small></span>
                  <span className="row-chevron"><ChevronDown size={15} /></span>
                </button>;
              })}</div>
              <div className="worksite-card-footer"><span><i className="legend-dot hot" /> High attention</span><span><i className="legend-dot warm" /> Elevated</span><span><i className="legend-dot cool" /> Routine</span><small>Prototype screening scores · not WBGT</small></div>
            </section>

            <section className="surface-card forecast-card">
              <SectionTitle eyebrow="ENVIRONMENTAL INTELLIGENCE" title="Hourly heat attention" detail="Forecast-derived screening for a heavy outdoor task." action={<span className="forecast-source"><CloudSun size={13} /> {forecast?.source || "Open-Meteo"}</span>} />
              {forecast?.hours?.length ? <div className="forecast-chart">
                <div className="chart-y-labels"><span>Critical</span><span>High</span><span>Elevated</span><span>Routine</span></div>
                <div className="chart-area"><div className="chart-guides"><i /><i /><i /><i /></div>
                  <div className="chart-bars">{forecast.hours.slice(0, 12).map((item, index) => <div className="chart-column" key={item.time + index}>
                    <div className="chart-bar-track"><i className={"chart-bar " + scoreTone(item.band)} style={{ height: Math.max(5, item.score) + "%" }} title={item.headline + " · score " + item.score} /></div><span>{formatTime(item.time)}</span>
                  </div>)}</div>
                </div>
              </div> : <div className="forecast-empty"><div className="forecast-empty-icon"><CloudSun size={21} /></div><strong>Hourly risk forecast will appear here</strong><span>Connect the API to load forecast-derived screening values.</span></div>}
              <div className="forecast-summary">
                <div><span className="summary-icon"><ThermometerSun size={15} /></span><span><small>Next forecast hour</small><strong>{topHour?.temperature_c != null ? topHour.temperature_c + "°C" : "—"}</strong></span></div>
                <div><span className="summary-icon"><Droplets size={15} /></span><span><small>Relative humidity</small><strong>{topHour?.relative_humidity != null ? topHour.relative_humidity + "%" : "—"}</strong></span></div>
                <div><span className="summary-icon"><Wind size={15} /></span><span><small>Wind speed</small><strong>{topHour?.wind_speed_ms != null ? topHour.wind_speed_ms + " m/s" : "—"}</strong></span></div>
                <div><span className="summary-icon"><Sun size={15} /></span><span><small>Forecast peak</small><strong>{peakTemperature ? peakTemperature.toFixed(1) + "°C" : "—"}</strong></span></div>
              </div>
              <div className="forecast-disclaimer">{forecast?.disclaimer || "Forecast screening only. This is not an on-site WBGT measurement or a safe-work clearance."}</div>
            </section>
          </div>

          <div className="dashboard-secondary">
            <section id="action-center" className="surface-card action-center">
              <SectionTitle eyebrow="SUPERVISOR WORKFLOW" title="Action center" detail="Close the loop on safety measures." />
              {selectedAlert ? <>
                <div className="selected-alert-banner"><div><span className="selected-alert-caption">SELECTED WORKSITE</span><strong>{selectedSite?.name?.replace(" Demonstration Worksite", "") || "Worksite"}</strong><small>{selectedSite?.district || "South India"} · Screening score {selectedAlert.score}</small></div><span className={"risk-tag " + scoreTone(selectedAlert.band)}>{bandLabel(selectedAlert.band)}</span></div>
                {!selectedAlert.acknowledged ? <button className="acknowledge-button" disabled={!apiReady || busy === "ack"} onClick={acknowledge}>{busy === "ack" ? "Recording..." : <><CheckCircle2 size={15} /> Acknowledge safety review</>}</button> : <div className="acknowledged-line"><CheckCircle2 size={14} /><span>Reviewed by {selectedAlert.acknowledged_by || "supervisor"}</span></div>}
                <div className="action-items-heading"><strong>Protective checklist</strong><span>{selectedAlert.actions.filter((item) => item.status === "completed").length} / {selectedAlert.actions.length} completed</span></div>
                <div className="action-items-list">{selectedAlert.actions.map((action) => <div className="action-item" key={action.id}>
                  <span className={"action-status-icon " + action.status}>{action.status === "completed" ? <Check size={13} /> : action.status === "in_progress" ? <Clock3 size={13} /> : <span />}</span>
                  <span className="action-item-copy"><strong>{action.title}</strong><small>{action.status.replace("_", " ")}{action.notes ? " · " + action.notes : ""}</small></span>
                  {action.status !== "completed" && action.status !== "waived" && <button className="mini-complete" disabled={!apiReady || busy === action.id} onClick={() => updateAction(action, "completed")} aria-label={"Complete " + action.title}>{busy === action.id ? "..." : <Check size={14} />}</button>}
                </div>)}</div>
                <button className="notify-button" disabled={!apiReady || busy === "notify"} onClick={notifyTeam}><Send size={14} />{busy === "notify" ? "Queueing notification..." : "Queue team notification"}</button>
              </> : <div className="empty-state">No alerts are available in this workspace.</div>}
            </section>

            <section className="readiness-card">
              <div className="readiness-heading"><span><ShieldCheck size={16} /></span><div><strong>Worksite readiness</strong><small>Across monitored sites</small></div></div>
              <div className="readiness-number">{alerts.length ? Math.round(alerts.reduce((sum, item) => sum + item.actions.filter((action) => action.status === "completed").length, 0) / Math.max(1, alerts.reduce((sum, item) => sum + item.actions.length, 0)) * 100) : 0}<small>%</small></div>
              <div className="readiness-track"><i style={{ width: (alerts.length ? alerts.reduce((sum, item) => sum + item.actions.filter((action) => action.status === "completed").length, 0) / Math.max(1, alerts.reduce((sum, item) => sum + item.actions.length, 0)) * 100 : 0) + "%" }} /></div>
              <p>Share of demonstration checklist items recorded as completed. This is not a safety certification.</p>
            </section>
          </div>
        </div>

        <section className="bottom-ops-grid">
          <div className="surface-card upcoming-card"><SectionTitle eyebrow="FIELD OPERATIONS" title="Upcoming shifts" detail="Planned outdoor work windows." action={<button className="text-action" onClick={() => setView("shifts")}>Manage shifts <ArrowUpRight size={14} /></button>} />
            {shifts.slice(0, 3).length ? shifts.slice(0, 3).map((shift) => <div className="upcoming-row" key={shift.id}><span className="shift-date-icon"><CalendarDays size={16} /></span><span className="upcoming-copy"><strong>{sites.find((site) => site.id === shift.worksite_id)?.name?.replace(" Demonstration Worksite", "") || "Worksite"}</strong><small>{formatShiftTime(shift.starts_at)} – {formatTime(shift.ends_at)}</small></span><span className={"shift-status " + shift.status}>{shift.status}</span></div>) : <div className="empty-state">No shifts planned yet.</div>}
          </div>
          <div className="insight-card"><div className="insight-icon"><Gauge size={18} /></div><div className="section-eyebrow">OPERATIONAL PRINCIPLE</div><h3>Warnings are only useful when teams can act on them.</h3><p>Record the review, confirm the protective measure and keep workers informed in a language they understand.</p><button onClick={() => setView("worker")}>See worker experience <ArrowUpRight size={14} /></button></div>
        </section>
        <div className="page-footnote"><span className="footnote-dot" />{status} <span>·</span> Demo records reset when the API restarts. Forecasts are not WBGT readings.</div>
      </div>}

      {view === "worker" && <div className="page-content worker-page">
        <div className="page-heading-row"><div><div className="overline">WORKER EXPERIENCE <span className="overline-dot" /> {language.toUpperCase()}</div><h1>Your safety comes <span>first.</span></h1><p className="page-subtitle">Simple, practical guidance for people working outdoors.</p></div><span className="connection-pill connected"><span /> {language === "te" ? "తెలుగు సహాయం" : language === "hi" ? "हिन्दी सहायता" : "Worker-first guidance"}</span></div>
        <section className="worker-feature">
          <div className="worker-feature-copy"><div className="hero-kicker"><span className="live-dot" /> PERSONAL HEAT-SAFETY BRIEFING</div><h2>Know the conditions.<br /><em>Take the right action.</em></h2><p>{guidance}</p><div className="worker-alert-note"><ShieldAlert size={16} /><span>This screening score is not a medical assessment or permission to continue working. Follow your worksite safety procedure.</span></div></div>
          <div className="worker-feature-score"><div className={"worker-score-ring " + scoreTone(selectedAlert?.band || "routine")} style={{ "--score": (selectedAlert?.score ?? 0) + "%" } as React.CSSProperties}><div><strong>{selectedAlert?.score ?? "—"}</strong><small>attention score</small></div></div><span className={"risk-tag " + scoreTone(selectedAlert?.band || "routine")}>{bandLabel(selectedAlert?.band || "routine")}</span><small>{selectedSite?.name?.replace(" Demonstration Worksite", "") || "Select a worksite"}</small></div>
        </section>
        <div className="worker-select-row"><label><span>YOUR WORKSITE</span><select className="form-select" value={selected} onChange={(event) => setSelected(event.target.value)}>{alerts.map((alert) => <option key={alert.id} value={alert.id}>{sites.find((site) => site.id === alert.site_id)?.name || alert.site_id}</option>)}</select></label><div className="worker-weather-chip"><CloudSun size={17} /><span><small>Forecast temperature</small><strong>{topHour?.temperature_c != null ? topHour.temperature_c + "°C" : "—"}</strong></span><i /></div></div>
        <SectionTitle eyebrow="SIMPLE STEPS · EVERY SHIFT" title="What you can do right now" detail="Your supervisor is responsible for safe work arrangements. You can always report concerns." />
        <div className="worker-guidance-grid">
          <article className="guidance-card"><span className="guidance-symbol water"><Droplets size={20} /></span><div className="guidance-index">01 / HYDRATION</div><h3>Keep water close.</h3><p>{copy.water}</p></article>
          <article className="guidance-card"><span className="guidance-symbol shade"><Sun size={20} /></span><div className="guidance-index">02 / RECOVERY</div><h3>Use shade and breaks.</h3><p>{copy.shade}</p></article>
          <article className="guidance-card"><span className="guidance-symbol workload"><Activity size={20} /></span><div className="guidance-index">03 / WORKLOAD</div><h3>Listen to your body.</h3><p>{copy.workload}</p></article>
          <article className="guidance-card urgent"><span className="guidance-symbol urgent"><AlertTriangle size={20} /></span><div className="guidance-index">04 / GET HELP</div><h3>Feeling unwell?</h3><p>{copy.symptoms}</p></article>
        </div>
        <section className="worker-emergency"><span className="emergency-icon"><ShieldAlert size={19} /></span><div><strong>Serious symptoms need urgent help.</strong><p>Confusion, collapse, fainting or seizures require immediate emergency response and urgent medical attention. Do not wait for an app alert.</p></div><span className="emergency-label">STOP · TELL SOMEONE · GET HELP</span></section>
      </div>}

      {view === "shifts" && <div className="page-content">
        <div className="page-heading-row"><div><div className="overline">FIELD OPERATIONS <span className="overline-dot" /> SHIFT MANAGEMENT</div><h1>Plan work around <span>the conditions.</span></h1><p className="page-subtitle">Create and review outdoor work windows with the task context attached.</p></div><button className="button button-primary" onClick={() => setShiftFormOpen((value) => !value)}><Plus size={16} /> Plan a shift</button></div>
        {shiftFormOpen && <section className="surface-card shift-form-card"><div className="shift-form-heading"><div><div className="section-eyebrow">NEW WORK WINDOW</div><h2>Create a shift plan</h2><p>Times are converted to UTC before they are sent to the API.</p></div><button className="close-button" onClick={() => setShiftFormOpen(false)} aria-label="Close shift form"><X size={17} /></button></div>
          <form className="shift-form" onSubmit={createShift}>
            <label className="field-span"><span>Worksite</span><select className="form-select" value={shiftDraft.worksite_id} onChange={(event) => setShiftDraft((draft) => ({ ...draft, worksite_id: event.target.value }))}>{sites.map((site) => <option key={site.id} value={site.id}>{site.name}</option>)}</select></label>
            <label><span>Starts</span><input className="form-input" type="datetime-local" required value={shiftDraft.starts_at} onChange={(event) => setShiftDraft((draft) => ({ ...draft, starts_at: event.target.value }))} /></label>
            <label><span>Ends</span><input className="form-input" type="datetime-local" required value={shiftDraft.ends_at} onChange={(event) => setShiftDraft((draft) => ({ ...draft, ends_at: event.target.value }))} /></label>
            <label><span>Workload</span><select className="form-select" value={shiftDraft.workload} onChange={(event) => setShiftDraft((draft) => ({ ...draft, workload: event.target.value }))}><option value="light">Light</option><option value="moderate">Moderate</option><option value="heavy">Heavy</option></select></label>
            <label><span>Sun exposure</span><select className="form-select" value={shiftDraft.solar_exposure} onChange={(event) => setShiftDraft((draft) => ({ ...draft, solar_exposure: event.target.value }))}><option value="shade">Shade</option><option value="mixed">Mixed</option><option value="direct_sun">Direct sun</option></select></label>
            <label className="field-span"><span>Team / shift note</span><input className="form-input" placeholder="e.g. Morning harvest team" value={shiftDraft.note} onChange={(event) => setShiftDraft((draft) => ({ ...draft, note: event.target.value }))} /></label>
            <div className="shift-form-actions"><span>Demo mode · changes reset when the API restarts.</span><button className="button button-primary" type="submit" disabled={!apiReady || busy === "shift"}>{busy === "shift" ? "Saving shift..." : <><Plus size={15} /> Create shift</>}</button></div>
          </form>
        </section>}
        <section className="surface-card all-shifts-card"><SectionTitle eyebrow="SCHEDULE" title="Planned work windows" detail={shifts.length + " shifts in the demonstration planner"} /><div className="shift-table-head"><span>WORKSITE / TEAM</span><span>STARTS</span><span>ENDS</span><span>WORKLOAD</span><span>STATUS</span></div>
          {shifts.length ? shifts.map((shift) => <div className="shift-table-row" key={shift.id}><div className="shift-site-cell"><span className="shift-date-icon"><CalendarDays size={16} /></span><span><strong>{sites.find((site) => site.id === shift.worksite_id)?.name?.replace(" Demonstration Worksite", "") || shift.worksite_id}</strong><small>{shift.note || "Outdoor team"}</small></span></div><span>{formatShiftTime(shift.starts_at)}</span><span>{formatShiftTime(shift.ends_at)}</span><span className="workload-cell">{shift.workload}<small>{shift.solar_exposure.replace("_", " ")}</small></span><span className={"shift-status " + shift.status}>{shift.status}</span></div>) : <div className="empty-state">No shifts planned yet. Add a work window to start coordinating the team.</div>}
        </section>
        <div className="page-footnote"><span className="footnote-dot" />Shift records are in-memory demonstration data. Configure authenticated database persistence before operational use.</div>
      </div>}
    </main>
  </div>;
}
