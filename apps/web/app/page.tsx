"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity, AlertCircle, AlertTriangle, ArrowRight, ArrowUpRight,
  Bell, BookOpen, CalendarDays, Check, CheckCircle2, ChevronDown,
  ChevronLeft, ChevronRight, ClipboardList, CloudSun, Download,
  Droplets, FileBarChart, FileText, Filter, Gauge, HeartPulse,
  MapPin, Menu, Plus, Search, Settings, Shield, ShieldAlert,
  ShieldCheck, Sun, Thermometer, ThermometerSun, Users, Wind, X,
  Clock3, Building2, UserRound, Eye, RefreshCw, Send, Phone,
  CalendarRange, MoreVertical
} from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

type Site = { id: string; name: string; district: string; latitude: number; longitude: number; work_type: string; worker_count: number };
type ActionStatus = "open" | "in_progress" | "completed" | "waived";
type ProtectiveAction = { id: string; title: string; status: ActionStatus; notes: string | null };
type Alert = { id: string; site_id: string; score: number; band: string; acknowledged: boolean; acknowledged_by: string | null; actions: ProtectiveAction[] };
type WeatherHour = { time: string; temperature_c: number | null; relative_humidity: number | null; wind_speed_ms: number | null };
type Weather = { hours: WeatherHour[]; source: string; timezone?: string; disclaimer?: string };
type ForecastHour = { time: string; temperature_c: number; score: number; band: string; headline: string };
type RiskForecast = { hours: ForecastHour[]; source: string; disclaimer: string };
type Shift = { id: string; worksite_id: string; starts_at: string; ends_at: string; workload: string; solar_exposure: string; note: string | null; status: string };
type View = "dashboard" | "sites" | "people" | "reports" | "learning" | "schedule" | "worker";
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
const scoreTone = (band: string) => band === "critical" || band === "high" ? "hot" : band === "elevated" ? "warm" : "cool";
const formatTime = (value?: string) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
};
const formatShiftTime = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
};

const roster = [
  { name: "Brett Lauble", role: "Site supervisor", initials: "BL", color: "mint", phone: "Primary contact" },
  { name: "Tater Bug", role: "Safety lead", initials: "TB", color: "lavender", phone: "Field support" },
  { name: "Angie O'Bryan", role: "Team coordinator", initials: "AO", color: "peach", phone: "Shift coordination" }
];

const schedulePeople = ["A. Gellongin", "O. Reihswaher", "L. Zihn", "L. Alexander", "A. McCoy", "R. Richards", "D. Russell", "E. Pena", "K. Murphy", "A. Mati", "J. James", "K. Charles", "J. Morgan", "S. Schwarzenegger"];

function MetricCard({ icon, label, value, detail }: { icon: React.ReactNode; label: string; value: string | number; detail: string }) {
  return <article className="metric-card"><span className="metric-icon">{icon}</span><div><small>{label}</small><strong>{value}</strong><em>{detail}</em></div></article>;
}

function SectionTitle({ eyebrow, title, detail, action }: { eyebrow?: string; title: string; detail?: string; action?: React.ReactNode }) {
  return <div className="section-title"><div>{eyebrow && <div className="section-eyebrow">{eyebrow}</div>}<h2>{title}</h2>{detail && <p>{detail}</p>}</div>{action}</div>;
}

export default function Home() {
  const [view, setView] = useState<View>("dashboard");
  const [language, setLanguage] = useState<Language>("en");
  const [sites, setSites] = useState<Site[]>(fallbackSites);
  const [alerts, setAlerts] = useState<Alert[]>(fallbackAlerts);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [weather, setWeather] = useState<Weather | null>(null);
  const [forecast, setForecast] = useState<RiskForecast | null>(null);
  const [selected, setSelected] = useState("alert-punganur");
  const [status, setStatus] = useState("Demo workspace · live conditions are not connected");
  const [loading, setLoading] = useState(false);
  const [apiReady, setApiReady] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [guidance, setGuidance] = useState("Your safety comes first. Follow your worksite safety plan.");
  const [shiftFormOpen, setShiftFormOpen] = useState(false);
  const [shiftDraft, setShiftDraft] = useState({
    worksite_id: fallbackSites[0].id, starts_at: "2026-12-14T06:00", ends_at: "2026-12-14T10:00",
    workload: "moderate", solar_exposure: "mixed", note: ""
  });
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const [monitoringPaused, setMonitoringPaused] = useState(false);
  const [manualCheckOpen, setManualCheckOpen] = useState(false);
  const [weekOffset, setWeekOffset] = useState(0);
  const [scheduleAssignments, setScheduleAssignments] = useState<Record<string, string[]>>({});
  const [assignedSearch, setAssignedSearch] = useState("");
  const [scheduleFilter, setScheduleFilter] = useState("All shifts");
  const [scheduleFiltersOpen, setScheduleFiltersOpen] = useState(false);
  const [schedulePublished, setSchedulePublished] = useState(false);
  const [scheduleBookmarked, setScheduleBookmarked] = useState(false);
  const [scheduleFeedback, setScheduleFeedback] = useState("Sample roster · assignments are for interface demonstration.");
  const [demoNotifications, setDemoNotifications] = useState(0);
  const [archiveMessage, setArchiveMessage] = useState("");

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
      setStatus("Connected · demonstration ledger · " + (weatherData ? "Open-Meteo forecast available" : "weather forecast unavailable"));
    } catch {
      setApiReady(false);
      setSites(fallbackSites);
      setAlerts(fallbackAlerts);
      setStatus("Demo mode · API unavailable · actions remain disabled");
    } finally { setLoading(false); }
  }

  useEffect(() => { void loadWorkspace(); }, []);

  useEffect(() => { window.scrollTo(0, 0); }, [view]);

  useEffect(() => {
    if (!selectedAlert) return;
    requestJson("/api/v1/guidance", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language, band: selectedAlert.band })
    }).then((data) => setGuidance(data.message)).catch(() => {
      setGuidance("Follow your worksite safety plan. Keep water accessible, take planned recovery breaks and report symptoms immediately.");
    });
  }, [language, selectedAlert?.id, selectedAlert?.band]);

  async function acknowledge() {
    if (!selectedAlert) return;
    setBusy("ack");
    try {
      if (!apiReady) {
        setAlerts((items) => items.map((item) => item.id === selectedAlert.id
          ? { ...item, acknowledged: true, acknowledged_by: "Demo supervisor · local" }
          : item));
        setStatus("Safety review acknowledged in this browser session. It is not synced to a server.");
        return;
      }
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
    if (!selectedAlert) return;
    setBusy(action.id);
    try {
      if (!apiReady) {
        setAlerts((items) => items.map((item) => item.id === selectedAlert.id
          ? { ...item, actions: item.actions.map((entry) => entry.id === action.id
              ? { ...entry, status: actionStatus, notes: actionStatus === "completed" ? "Completed in local demo session." : entry.notes }
              : entry) }
          : item));
        setStatus("Protective action updated in this browser session. It is not synced to a server.");
        return;
      }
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
    if (!selectedAlert) return;
    setBusy("notify");
    try {
      if (!apiReady) {
        setDemoNotifications((value) => value + 1);
        setStatus("Team alert recorded in this browser session only. No SMS, push or external message was sent.");
        return;
      }
      await requestJson("/api/v1/alerts/" + selectedAlert.id + "/notify", { method: "POST" });
      setDemoNotifications((value) => value + 1);
      setStatus("Demo notification queued. No SMS or push message has been sent.");
    } catch { setStatus("Could not queue notification. Check the API connection."); }
    finally { setBusy(null); }
  }

  async function createShift(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const start = new Date(shiftDraft.starts_at);
    const end = new Date(shiftDraft.ends_at);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
      const message = "Choose a valid shift window. End time must be after start time.";
      setStatus(message);
      setScheduleFeedback(message);
      return;
    }
    setBusy("shift");
    try {
      const payload = { ...shiftDraft, starts_at: start.toISOString(), ends_at: end.toISOString() };
      const created: Shift = apiReady
        ? await requestJson("/api/v1/shifts", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          })
        : {
            id: "local-demo-" + Date.now(),
            worksite_id: payload.worksite_id,
            starts_at: payload.starts_at,
            ends_at: payload.ends_at,
            workload: payload.workload,
            solar_exposure: payload.solar_exposure,
            note: payload.note || "Locally created demo shift",
            status: "planned"
          };
      setShifts((items) => [...items, created]);
      setShiftFormOpen(false);
      const message = apiReady
        ? "Shift saved to the demonstration API."
        : "Shift created in this browser session only. Connect the API to sync it.";
      setStatus(message);
      setScheduleFeedback(message);
    } catch {
      const message = "Could not create shift. Check the API connection and try again.";
      setStatus(message);
      setScheduleFeedback(message);
    } finally { setBusy(null); }
  }

  function exportReport() {
    const rows = [
      ["Worksite", "District", "Screening score", "Risk band", "Open actions"],
      ...alerts.map((alert) => {
        const site = sites.find((item) => item.id === alert.site_id);
        return [site?.name || alert.site_id, site?.district || "", String(alert.score), alert.band, String(openActions(alert))];
      })
    ];
    const csv = rows.map((row) => row.map((cell) => '"' + cell.replace(/"/g, '""') + '"').join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = "heatsafe-demonstration-report.csv"; anchor.click();
    URL.revokeObjectURL(url);
    setStatus("CSV report exported from the current demonstration records.");
  }

  const navItems: Array<{ id: View; label: string; icon: React.ReactNode }> = [
    { id: "dashboard", label: "Dashboard", icon: <Activity size={15} /> },
    { id: "sites", label: "Sites", icon: <MapPin size={15} /> },
    { id: "people", label: "People", icon: <Users size={15} /> },
    { id: "reports", label: "Reports", icon: <FileBarChart size={15} /> },
    { id: "learning", label: "Learning", icon: <BookOpen size={15} /> },
    { id: "worker", label: "Worker", icon: <ShieldCheck size={15} /> },
    { id: "schedule", label: "Schedule", icon: <CalendarDays size={15} /> }
  ];

  const siteName = selectedSite?.name?.replace(" Demonstration Worksite", "") || "Punganur";
  const selectedScore = selectedAlert?.score ?? 68;
  const scheduleDays = Array.from({ length: 5 }, (_, index) => {
    const date = new Date(2023, 4, 8 + index + weekOffset * 7);
    const key = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
    return { key, label: date.toLocaleDateString("en-IN", { month: "short", day: "numeric" }), weekday: date.toLocaleDateString("en-IN", { weekday: "short" }).toUpperCase() };
  });
  const rangeStart = new Date(2023, 4, 8 + weekOffset * 7);
  const rangeEnd = new Date(2023, 4, 21 + weekOffset * 7);
  const scheduleRangeLabel = rangeStart.toLocaleDateString("en-IN", { month: "short", day: "numeric" }) + " – " + rangeEnd.toLocaleDateString("en-IN", { month: "short", day: "numeric" }) + " (" + rangeStart.getFullYear() + ")";

  function addSchedulePerson(slot: string) {
    const assignmentCount = Object.values(scheduleAssignments).reduce((sum, names) => sum + names.length, 0);
    const nextPerson = schedulePeople[assignmentCount % schedulePeople.length];
    setScheduleAssignments((current) => ({ ...current, [slot]: [...(current[slot] || []), nextPerson] }));
    setScheduleFeedback(nextPerson + " added to the selected shift.");
  }

  return <div className={"heat-app " + (view === "schedule" ? "schedule-mode" : "")}>
    <header className="top-header">
      <button className="brand" onClick={() => setView("dashboard")} aria-label="HeatSafe home">
        <span className="brand-mark"><ThermometerSun size={20} /></span>
        <span className="brand-copy"><strong>HEAT<span>SAFE</span></strong><small>HEAT RISK MONITORING SYSTEM</small></span>
      </button>
      <nav className="primary-nav" aria-label="Primary navigation">
        {navItems.map((item) => <button key={item.id} className={view === item.id ? "active" : ""} onClick={() => setView(item.id)}>{item.icon}<span>{item.label}</span></button>)}
      </nav>
      <div className="header-actions">
        <button className="header-icon" aria-label="Notifications" onClick={() => { setView("dashboard"); document.getElementById("alert-feed")?.scrollIntoView({ behavior: "smooth", block: "center" }); }}><Bell size={17} /><i>{totals.unacknowledged}</i></button>
        <button className="admin-menu"><span className="admin-avatar">S</span><span><strong>System Admin</strong><small>SUPERVISOR</small></span><ChevronDown size={13} /></button>
        <button className="header-icon mobile-menu" aria-label="Menu" onClick={() => setView(view === "dashboard" ? "schedule" : "dashboard")}><Menu size={18} /></button>
      </div>
    </header>

    {view === "dashboard" && <main className="dashboard-page">
      <div className="site-heading">
        <span className="site-pin"><MapPin size={22} /></span>
        <div><h1>{siteName.toUpperCase()}</h1><p>{selectedSite?.district || "Chittoor"}, Andhra Pradesh <i /> <span className="active-label">● Active monitoring</span></p></div>
        <div className="site-heading-tools"><span className="demo-chip">DEMO WORKSPACE</span><button className="icon-soft" onClick={() => void loadWorkspace()} disabled={loading} aria-label="Refresh monitoring"><RefreshCw size={16} /></button><button className="icon-soft" aria-label="More site options"><MoreVertical size={16} /></button></div>
      </div>

      <div className="dashboard-layout">
        <div className="dashboard-primary">
          <section className="panel conditions-panel">
            <SectionTitle eyebrow="CURRENT CONDITIONS" title="Heat exposure overview" action={<span className="sample-label"><i /> SAMPLE DISPLAY</span>} />
            <div className="conditions-layout">
              <div className="heat-reading">
                <div className="reading-top"><span>DEMO READING</span><span>Reference 82.0°F</span></div>
                <div className="reading-value">76.5<sup>°F</sup></div>
                <strong>Heat index · illustrative</strong>
                <div className="reading-divider" />
                <div className="reading-bottom"><span>Margin to reference</span><b>+5.5°F</b></div>
                <div className="reading-glow"><Thermometer size={96} /></div>
              </div>
              <div className="condition-stats">
                <div><small>Air temperature</small><strong>{topHour?.temperature_c != null ? (topHour.temperature_c * 9 / 5 + 32).toFixed(1) + "°F" : "62°F"}</strong></div>
                <div><small>Heat index</small><strong>62°F</strong></div>
                <div><small>Humidity</small><strong>{topHour?.relative_humidity != null ? topHour.relative_humidity + "%" : "70%"}</strong></div>
                <div><small>Wind speed</small><strong>{topHour?.wind_speed_ms != null ? (topHour.wind_speed_ms * 2.237).toFixed(1) + " mph" : "3 mph"}</strong></div>
                <div className="next-check"><small>Next review</small><strong>08:00 AM <em>(sample)</em></strong></div>
                <div className="next-check"><small>Monitoring window</small><strong>Until 07:00 PM</strong></div>
                <div className="condition-actions"><button className="button-outline" onClick={() => setView("worker")}><Eye size={14} /> View details</button><button className="button-orange" onClick={() => setMonitoringPaused((value) => !value)}>{monitoringPaused ? "Resume monitoring" : "Ⅱ Pause monitoring"}</button></div>
              </div>
            </div>
            <p className="panel-disclaimer">Illustrative screen values only. This is not an on-site WBGT measurement or a work-clearance decision.</p>
          </section>

          <section className="panel monitoring-panel">
            <SectionTitle eyebrow="MONITORING & ALERTS" title="Site monitoring preferences" action={<span className={"status-pill " + (monitoringPaused ? "paused" : "active")}>{monitoringPaused ? "Paused (demo)" : "Monitoring active"}</span>} />
            <div className="setting-row"><div><strong>Smart alerts (push)</strong><small>Send supervisor alerts when a site requires attention.</small></div><button className={"toggle " + (alertsEnabled ? "on" : "")} aria-label="Toggle smart alerts" aria-pressed={alertsEnabled} onClick={() => setAlertsEnabled((value) => !value)}><i /></button></div>
            <div className="monitoring-meta">
              <div><small>Monitoring and alert hours</small><strong>11:00 AM IST – 7:00 PM IST <a>(Custom)</a></strong></div>
              <div><small>Active days</small><strong>Mon, Tue, Wed, Thu, Fri</strong></div>
              <div><small>Alert transitions</small><strong className="transition-chips"><i>MEDIUM → HIGH</i><i>HIGH → EXTREME</i></strong></div>
            </div>
            <button className="edit-monitoring" onClick={() => setManualCheckOpen((value) => !value)}>{manualCheckOpen ? "Close settings" : "Edit monitoring settings"}</button>
            {manualCheckOpen && <div className="inline-editor"><strong>Manual review</strong><span>Confirm shade, water access, rest timing and supervisor coverage before the next outdoor work window.</span><button onClick={() => { setStatus("Manual site review noted in this demonstration session."); setManualCheckOpen(false); }}>Record review note</button></div>}
          </section>

          <section className="panel action-panel">
            <SectionTitle eyebrow="SITE ACTIONS" title="Manage this site" />
            <div className="site-actions">
              <button className="action-primary" onClick={exportReport}><Download size={15} /> Export report</button>
              <button onClick={() => setView("reports")}><FileText size={15} /> View history</button>
              <button onClick={() => { setManualCheckOpen(true); document.querySelector(".monitoring-panel")?.scrollIntoView({ behavior: "smooth", block: "center" }); }}><ThermometerSun size={15} /> Manual check</button>
              <button className="archive-action" onClick={() => setArchiveMessage("Archive is disabled in the demonstration workspace. No site data was removed.")}><ClipboardList size={15} /> Archive site</button>
            </div>
            {archiveMessage && <p className="inline-notice">{archiveMessage}</p>}
          </section>
        </div>

        <aside className="dashboard-secondary">
          <section className="panel team-panel">
            <SectionTitle eyebrow="TEAM ASSIGNMENT" title="Site team" action={<button className="text-button" onClick={() => setView("people")}>View all</button>} />
            <div className="team-summary"><div className="team-summary-icon"><Users size={21} /></div><div><strong>Field response team</strong><small>{selectedSite?.worker_count || 28} workers · {selectedSite?.work_type || "outdoor"} operations</small></div></div>
            <div className="team-lead"><span className="team-avatar purple">BL</span><span><strong>Brett Lauble</strong><small>Site supervisor</small></span><span className="team-presence">Active</span></div>
            <div className="team-lead"><span className="team-avatar teal">TB</span><span><strong>Tater Bug</strong><small>Safety lead</small></span><button className="call-button" aria-label="Phone contact not configured" title="No phone number configured for this demo contact" onClick={() => setStatus("No telephone number is configured for this demonstration contact.")}><Phone size={13} /></button></div>
            <div className="team-lead"><span className="team-avatar coral">AO</span><span><strong>Angie O'Bryan</strong><small>Team coordinator</small></span><span className="team-presence">Active</span></div>
            <button className="send-group" onClick={() => void notifyTeam()} disabled={busy === "notify"}><Send size={14} /> {busy === "notify" ? "Queueing..." : "Send group alert"}</button>
          </section>

          <section className="panel alerts-panel" id="alert-feed">
            <SectionTitle eyebrow="RECENT ALERTS" title="Activity feed" action={<span className="alert-counter">{totals.unacknowledged} new</span>} />
            <div className="alert-feed">
              {alerts.slice(0, 3).map((alert) => {
                const site = sites.find((item) => item.id === alert.site_id);
                return <button key={alert.id} className="alert-entry" onClick={() => { setSelected(alert.id); setView("sites"); }}>
                  <i className={"alert-feed-dot " + scoreTone(alert.band)} />
                  <span><b>{bandLabel(alert.band).toUpperCase()}</b><small>{site?.name?.replace(" Demonstration Worksite", "") || "Worksite"} · {openActions(alert)} open actions</small></span>
                  <ChevronRight size={14} />
                </button>;
              })}
            </div>
          </section>
          <section className="system-status"><span className="status-check"><Check size={15} /></span><div><strong>System overview</strong><small>{apiReady ? "API connected" : "Demonstration mode"} · {sites.length} monitored sites</small></div><button onClick={() => void loadWorkspace()} aria-label="Refresh system"><RefreshCw size={14} /></button></section>
        </aside>

        <aside className="phone-preview" aria-label="Mobile monitoring preview">
          <div className="phone-shell">
            <div className="phone-notch" />
            <div className="phone-status"><span>3:27 ◒</span><span>▮▮▮  ◉  69</span></div>
            <div className="phone-brand"><span className="phone-brand-mark"><ThermometerSun size={20} /></span><strong>HEATSAFE</strong><small>Heat Risk Monitoring System</small></div>
            <div className="phone-content">
              <div className="phone-section-heading"><span className="phone-temp"><Thermometer size={15} /></span><strong>Active Monitoring</strong><button className="phone-view-all" onClick={() => setView("sites")}>View All →</button></div>
              <div className="phone-live"><i /> LEVEL 42 <span>5 Sessions Live</span></div>
              <div className="phone-site-card"><div className="phone-card-top"><strong>{siteName}</strong><span className="phone-low">ACTIVE</span></div><small>{selectedSite?.district || "Chittoor"}, Andhra Pradesh</small><div className="phone-line"><span>Current screening</span><b>76.5°F</b></div><div className="phone-line"><span>Last checked</span><b>Today · demo</b></div><div className="phone-line"><span>Next check</span><b>08:00 AM</b></div><button onClick={() => setView("worker")}>View heat details</button></div>
              <div className="phone-dots"><i /><i /><i /><i /></div>
              <div className="phone-section-heading"><span className="phone-chart-icon"><Activity size={15} /></span><strong>System Overview</strong></div>
              <div className="phone-kpis"><div><MapPin size={15} /><b>{sites.length}</b><small>Sites</small></div><div><Users size={15} /><b>5</b><small>Teams</small></div><div><UserRound size={15} /><b>{totals.workers}</b><small>Workers</small></div><div><Bell size={15} /><b>{demoNotifications}</b><small>Alerts sent</small></div></div>
              <div className="phone-quick"><ZapIcon /> Quick Actions</div>
            </div>
            <div className="phone-home" />
          </div>
        </aside>
      </div>
      <div className="dashboard-footnote"><span><i /> DEMO ENVIRONMENT</span><p>{status}. Screening scores are not WBGT readings and must not be used as a stand-alone safety clearance.</p></div>
    </main>}

    {view === "worker" && <main className="worker-page">
      <div className="page-toolbar"><div><span className="eyebrow">WORKER MOBILE EXPERIENCE</span><h1>Heat stress details</h1><p>Personal heat exposure guidance and work / rest recommendations.</p></div><span className="demo-chip">DEMO SCREEN</span></div>
      <section className="worker-risk-scene">
        <div className="scene-rings"><i /><i /><i /></div>
        <div className="worker-phone-device">
          <div className="worker-notch" />
          <div className="worker-phone-top"><span>3:26</span><span>▮▮▮ ◉ 83</span></div>
          <div className="worker-app-title"><span><ThermometerSun size={16} /></span><strong>Heat Stress Details</strong><X size={16} /></div>
          <div className="worker-phone-content">
            <div className="worker-risk-chip">HIGH RISK</div>
            <div className="worker-temp-title">Current heat conditions</div>
            <div className="worker-score-display">87.6<sup>°F</sup></div>
            <small>Adjusted heat index · sample value</small>
            <div className="phone-actual-row"><span>Actual</span><strong>85.8°F</strong></div>
            <div className="phone-risk-meter"><div className="risk-meter-label"><span>Risk level</span><b>Very high</b></div><div className="meter-gradient"><i /></div><small>Short work intervals only. Increased supervision and cooling measures needed.</small></div>
            <div className="worker-cycle-phone"><small>Recommended work / rest cycle</small><div><strong>45m work</strong><strong>15m rest</strong></div></div>
            <div className="worker-phone-footer">FOLLOW SITE SAFETY PROCEDURES</div>
          </div>
        </div>
        <div className="worker-chart-area">
          <span className="chart-risk-badge">High Risk</span>
          <svg viewBox="0 0 620 390" preserveAspectRatio="none" role="img" aria-label="Illustrative heat-risk curve rising into a high-risk zone">
            <defs><linearGradient id="heatArea" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#efb456" stopOpacity=".76"/><stop offset="100%" stopColor="#9ed76c" stopOpacity=".83"/></linearGradient><linearGradient id="heatLine" x1="0" x2="1"><stop offset="0%" stopColor="#d5ec61"/><stop offset="48%" stopColor="#eab84f"/><stop offset="100%" stopColor="#f27e6b"/></linearGradient></defs>
            <path d="M0 330 C90 300 105 236 174 180 C238 128 282 64 350 75 C440 90 502 158 620 188 L620 390 L0 390Z" fill="url(#heatArea)" opacity=".9"/>
            <path d="M0 330 C90 300 105 236 174 180 C238 128 282 64 350 75 C440 90 502 158 620 188" fill="none" stroke="url(#heatLine)" strokeWidth="5"/>
            <path d="M220 20 V390" stroke="#f3f5f7" strokeWidth="2" opacity=".8"/><circle cx="220" cy="157" r="9" fill="#f7f8f4" stroke="#dce7e7" strokeWidth="4"/>
          </svg>
          <div className="chart-reading-card"><div><span>Adjusted</span><strong>87.6°F</strong><small>Actual: 85.8°</small></div><div className="cycle-control"><span><Clock3 size={14} /> Work / Rest Cycle</span><div><b>45m</b><b>15m</b></div></div></div>
          <div className="chart-explainer"><span><AlertTriangle size={15} /> Work-rest guidance</span><p>Take planned cooling breaks, drink water regularly and stay in contact with your supervisor. This visual is illustrative, not a measured WBGT curve.</p></div>
        </div>
      </section>
      <section className="worker-actions-grid">
        <article><span className="guidance-icon water"><Droplets size={19} /></span><strong>Hydrate regularly</strong><p>{copy.water}</p></article>
        <article><span className="guidance-icon shade"><Sun size={19} /></span><strong>Use recovery shade</strong><p>{copy.shade}</p></article>
        <article><span className="guidance-icon body"><HeartPulse size={19} /></span><strong>Know the warning signs</strong><p>{copy.symptoms}</p></article>
      </section>
      <div className="worker-language"><span>Guidance language</span><select value={language} onChange={(event) => setLanguage(event.target.value as Language)}><option value="en">English</option><option value="te">తెలుగు</option><option value="hi">हिन्दी</option></select></div>
    </main>}

    {view === "schedule" && <main className="schedule-page">
      <aside className="schedule-sidebar">
        <div className="schedule-brand"><span><Users size={18} /></span><strong>HR Hub</strong><button aria-label="Collapse menu">«</button></div>
        <label className="schedule-search"><Search size={14} /><input placeholder="Global Search" value={assignedSearch} onChange={(event) => setAssignedSearch(event.target.value)} /></label>
        <button onClick={() => setView("dashboard")}><Activity size={15} /> Dashboard</button>
        <button onClick={() => { setScheduleBookmarked((value) => !value); setScheduleFeedback(scheduleBookmarked ? "Schedule removed from bookmarks." : "Schedule saved to bookmarks."); }}><BookOpen size={15} /> Bookmarks <span className="schedule-nav-tail">{scheduleBookmarked ? "★" : "⌄"}</span></button>
        <div className="schedule-nav-label">OPERATIONS</div>
        <button className="selected"><CalendarDays size={15} /> Schedule</button>
        <button onClick={() => { setView("reports"); setStatus("Timecard summary opened in Reports."); }}><Clock3 size={15} /> Timecard</button>
        <button onClick={() => { setView("reports"); setStatus("Payroll summary opened in Reports."); }}><FileBarChart size={15} /> Payroll</button>
        <div className="schedule-nav-label">HUMAN RESOURCES</div>
        <button onClick={() => setView("people")}><Users size={15} /> Employees</button>
        <button onClick={() => setView("learning")}><HeartPulse size={15} /> Benefits</button>
        <button onClick={() => setView("reports")}><FileText size={15} /> Documents</button>
        <div className="schedule-spacer" />
        <button onClick={() => setScheduleFeedback("Schedule preferences are currently stored in this browser session only.")}><Settings size={15} /> Settings</button>
        <button onClick={() => { setView("dashboard"); document.getElementById("alert-feed")?.scrollIntoView({ behavior: "smooth", block: "center" }); }}><Bell size={15} /> Notifications <span className="notification-count">{totals.unacknowledged || 23}</span></button>
        <div className="schedule-profile"><span>HS</span><div><b>HeatSafe Admin</b><small>Operations workspace</small></div><ChevronDown size={13} /></div>
      </aside>
      <section className="schedule-main">
        <div className="schedule-heading"><div><h1>Schedule</h1><p>Assign workers to shifts and coordinate work windows.</p></div><button className="add-shift-top" onClick={() => setShiftFormOpen((value) => !value)}><Plus size={15} /> Add shift</button></div>
        <div className="schedule-toolbar">
          <label className="schedule-search main-search"><Search size={15} /><input placeholder="Search" value={assignedSearch} onChange={(event) => setAssignedSearch(event.target.value)} /></label>
          <div className="filter-wrap"><button className={"filter-button " + (scheduleFiltersOpen ? "active" : "")} onClick={() => setScheduleFiltersOpen((value) => !value)}><Filter size={14} /> Filters</button>
            {scheduleFiltersOpen && <div className="schedule-filter-menu"><strong>Filter shifts</strong><select value={scheduleFilter} onChange={(event) => { setScheduleFilter(event.target.value); setScheduleFiltersOpen(false); }}><option>All shifts</option><option>Morning</option><option>Evening</option><option>Special</option></select><button onClick={() => { setScheduleFilter("All shifts"); setAssignedSearch(""); setScheduleFiltersOpen(false); }}>Clear filters</button></div>}
          </div>
          <div className="date-switch"><button onClick={() => setWeekOffset((value) => value - 1)} aria-label="Previous week"><ChevronLeft size={16} /></button><span>{scheduleRangeLabel} <CalendarDays size={13} /></span><button onClick={() => setWeekOffset((value) => value + 1)} aria-label="Next week"><ChevronRight size={16} /></button></div>
          <button className={"schedule-bookmark " + (scheduleBookmarked ? "active" : "")} onClick={() => { setScheduleBookmarked((value) => !value); setScheduleFeedback(scheduleBookmarked ? "Schedule removed from bookmarks." : "Schedule saved to bookmarks."); }} aria-label="Bookmark schedule"><BookOpen size={15} /></button>
          <button className={"publish-button " + (schedulePublished ? "published" : "")} onClick={() => { setSchedulePublished((value) => !value); setScheduleFeedback(schedulePublished ? "Schedule returned to draft in this demo session." : "Schedule marked as published in this demo session. No external notifications were sent."); }}>{schedulePublished ? "Published ✓" : "Publish"}</button>
        </div>
        {shiftFormOpen && <section className="panel shift-create-panel"><div className="shift-form-heading"><div><strong>Create an outdoor shift</strong><small>Attach worksite, exposure and workload context. Without the API, the new shift stays in this browser session.</small></div><button className="icon-soft" onClick={() => setShiftFormOpen(false)} aria-label="Close shift form"><X size={16} /></button></div><form className="shift-form" onSubmit={createShift}>
          <label>Worksite<select className="form-select" value={shiftDraft.worksite_id} onChange={(event) => setShiftDraft((draft) => ({ ...draft, worksite_id: event.target.value }))}>{sites.map((site) => <option key={site.id} value={site.id}>{site.name}</option>)}</select></label>
          <label>Starts<input className="form-input" type="datetime-local" required value={shiftDraft.starts_at} onChange={(event) => setShiftDraft((draft) => ({ ...draft, starts_at: event.target.value }))} /></label>
          <label>Ends<input className="form-input" type="datetime-local" required value={shiftDraft.ends_at} onChange={(event) => setShiftDraft((draft) => ({ ...draft, ends_at: event.target.value }))} /></label>
          <label>Workload<select className="form-select" value={shiftDraft.workload} onChange={(event) => setShiftDraft((draft) => ({ ...draft, workload: event.target.value }))}><option value="light">Light</option><option value="moderate">Moderate</option><option value="heavy">Heavy</option></select></label>
          <label>Sun exposure<select className="form-select" value={shiftDraft.solar_exposure} onChange={(event) => setShiftDraft((draft) => ({ ...draft, solar_exposure: event.target.value }))}><option value="shade">Shade</option><option value="mixed">Mixed</option><option value="direct_sun">Direct sun</option></select></label>
          <label>Team note<input className="form-input" placeholder="Morning field team" value={shiftDraft.note} onChange={(event) => setShiftDraft((draft) => ({ ...draft, note: event.target.value }))} /></label>
          <button className="button-orange" type="submit" disabled={busy === "shift"}>{busy === "shift" ? "Saving..." : "Create shift"}</button>
        </form></section>}
        <div className="schedule-session-status" aria-live="polite">{scheduleFeedback}</div>
        <div className="roster-board">
          <div className="roster-header"><div>POSITION & SHIFT</div>{scheduleDays.map((day) => <div key={day.key}><span>{day.weekday}</span><b>{day.label}</b></div>)}</div>
          {[
            { role: "Industrial Engineer", rows: [{ index: 0, shift: "Morning", hours: "8 AM – 3 PM", tone: "morning" }, { index: 1, shift: "Evening", hours: "3 PM – 10 PM", tone: "evening" }] },
            { role: "Pharmaceutical Machine Operator", rows: [{ index: 2, shift: "Morning", hours: "8 AM – 3 PM", tone: "morning" }, { index: 3, shift: "Special", hours: "6 PM – 10 PM", tone: "special" }] }
          ].map((group) => {
            const rows = group.rows.filter((row) => (scheduleFilter === "All shifts" || row.shift === scheduleFilter) && (!assignedSearch || group.role.toLowerCase().includes(assignedSearch.toLowerCase()) || schedulePeople.some((person) => person.toLowerCase().includes(assignedSearch.toLowerCase()))));
            if (!rows.length) return null;
            return <div className="roster-group" key={group.role}>
              <div className="roster-position" style={{ gridRow: "span " + rows.length }}><button className="role-add" onClick={() => addSchedulePerson(group.rows[0].index + "-" + scheduleDays[0].key)} aria-label={"Add worker to " + group.role}><Plus size={15} /></button><strong>{group.role}</strong></div>
              {rows.map((row) => <div className="roster-row-fragment" key={row.index}>
                <div className="roster-shift"><i className={"shift-color " + row.tone} /><div><strong>{row.shift}</strong><small>{row.hours}</small></div></div>
                {scheduleDays.map((day, dayIndex) => {
                  const slot = row.index + "-" + day.key;
                  const defaults = row.index === 0 ? (dayIndex === 0 ? ["A. Gellongin", "O. Reihswaher"] : dayIndex < 3 ? ["A. Gellongin"] : []) :
                    row.index === 1 ? (dayIndex < 4 ? ["L. Zihn"] : []) :
                    row.index === 2 ? (dayIndex === 1 ? ["A. Mati", "J. James", "K. Charles", "J. Morgan", "S. Schwarzenegger"] : ["L. Alexander", "A. McCoy", "R. Richards", "D. Russell", "E. Pena", "K. Murphy"]) :
                    (dayIndex === 0 ? ["K. Charles"] : []);
                  const names = scheduleAssignments[slot] || defaults;
                  const shown = assignedSearch && !group.role.toLowerCase().includes(assignedSearch.toLowerCase()) ? names.filter((name) => name.toLowerCase().includes(assignedSearch.toLowerCase())) : names;
                  return <div className="roster-day" key={slot}><div className="roster-assignees">{shown.map((name, index) => <span className="assignee-chip" key={name}><i className={"person-avatar tone-" + ((index + dayIndex) % 5)}>{name.split(" ").map(part => part[0]).join("").slice(0,2)}</i>{name}</span>)}</div><button className="add-assignee" onClick={() => addSchedulePerson(slot)} aria-label={"Add person to " + group.role + " " + row.shift + " on " + day.label}><Plus size={16} /></button></div>;
                })}
              </div>)}
            </div>;
          })}
        </div>
        <div className="schedule-legend"><span><i className="shift-color morning" /> Morning · 8 AM – 3 PM</span><span><i className="shift-color evening" /> Evening · 3 PM – 10 PM</span><span><i className="shift-color special" /> Special · 6 PM – 10 PM</span><span className="schedule-demo-note">DEMO ROSTER · SAMPLE ASSIGNMENTS</span></div>
        <section className="scheduled-plans"><SectionTitle eyebrow="API-BACKED SHIFT PLANS" title="Created work windows" detail={shifts.length + " planned shifts saved in the demo API"} />
          {shifts.length ? shifts.map((shift) => <div className="planned-shift-row" key={shift.id}><strong>{sites.find((site) => site.id === shift.worksite_id)?.name?.replace(" Demonstration Worksite", "") || "Worksite"}</strong><span>{formatShiftTime(shift.starts_at)} – {formatTime(shift.ends_at)}</span><small>{shift.workload} workload · {shift.solar_exposure.replace("_", " ")}</small></div>) : <p className="no-plans">No API-backed shift plans yet. Use Add shift to create a work window.</p>}
        </section>
        <div className="schedule-notice"><ShieldAlert size={15} /> Confirm on-site readings and supervisor approval before publishing outdoor work schedules. Publish status is local to this demo session.</div>
      </section>
    </main>}

    {view === "sites" && <main className="standard-page">
      <div className="page-toolbar"><div><span className="eyebrow">MONITORING NETWORK</span><h1>Worksites</h1><p>Review site conditions, risk screening and assigned actions.</p></div><button className="button-orange" onClick={() => setView("schedule")}><CalendarDays size={15} /> Plan shifts</button></div>
      <div className="site-card-grid">{alerts.map((alert) => { const site = sites.find((item) => item.id === alert.site_id); return <button className={"site-detail-card " + (selected === alert.id ? "selected" : "")} key={alert.id} onClick={() => setSelected(alert.id)}>
        <div className="site-card-top"><span className="site-card-icon"><Building2 size={19} /></span><span className={"risk-tag " + scoreTone(alert.band)}>{bandLabel(alert.band)}</span></div><h2>{site?.name?.replace(" Demonstration Worksite", "") || "Worksite"}</h2><p><MapPin size={13} /> {site?.district || "India"} district · {site?.work_type || "outdoor"}</p><div className="site-card-stats"><div><small>Workers</small><b>{site?.worker_count || 0}</b></div><div><small>Screening score</small><b>{alert.score}/100</b></div><div><small>Open actions</small><b>{openActions(alert)}</b></div></div><span className="site-card-link">Selected site <Check size={13} /></span>
      </button>; })}</div>
      {selectedAlert && <section className="panel site-action-panel">
        <SectionTitle eyebrow="SUPERVISOR ACTIONS" title={(selectedSite?.name?.replace(" Demonstration Worksite", "") || "Selected worksite") + " · Protective checklist"} detail="Acknowledge the review and record the safety measures completed by the team." action={<span className={"risk-tag " + scoreTone(selectedAlert.band)}>{bandLabel(selectedAlert.band)}</span>} />
        <div className="site-action-toolbar">
          <div><small>SCREENING SCORE</small><strong>{selectedAlert.score}<em>/100</em></strong></div>
          {!selectedAlert.acknowledged
            ? <button className="site-acknowledge" onClick={() => void acknowledge()} disabled={busy === "ack"}><CheckCircle2 size={14} /> {busy === "ack" ? "Recording..." : "Acknowledge review"}</button>
            : <span className="site-acknowledged"><CheckCircle2 size={14} /> Reviewed by {selectedAlert.acknowledged_by || "supervisor"}</span>}
        </div>
        <div className="site-action-list">{selectedAlert.actions.map((action) => <div className="site-action-row" key={action.id}>
          <span className={"site-action-state " + action.status}>{action.status === "completed" ? <Check size={13} /> : action.status === "in_progress" ? <Clock3 size={13} /> : <span />}</span>
          <div><strong>{action.title}</strong><small>{action.status.replace("_", " ")}{action.notes ? " · " + action.notes : ""}</small></div>
          {action.status !== "completed" && action.status !== "waived" && <button onClick={() => void updateAction(action, "completed")} disabled={busy === action.id}>{busy === action.id ? "Saving..." : "Mark done"}</button>}
        </div>)}</div>
        <button className="site-notify-button" onClick={() => void notifyTeam()} disabled={busy === "notify"}><Send size={14} /> {busy === "notify" ? "Recording alert..." : "Send team alert"}</button>
        <p className="site-action-note">{apiReady ? "API connected · updates are sent to the demonstration API." : "Local demo mode · updates stay in this browser session; no external alert is sent."}</p>
        <p className="site-action-feedback" role="status" aria-live="polite">{status}</p>
      </section>}
      <div className="page-note">Screening scores are prototype indicators, not on-site WBGT readings or medical work-clearance decisions.</div>
    </main>}

    {view === "people" && <main className="standard-page">
      <div className="page-toolbar"><div><span className="eyebrow">WORKFORCE</span><h1>People & teams</h1><p>Supervisor contacts and illustrative team assignments.</p></div><span className="demo-chip">DEMO DIRECTORY</span></div>
      <section className="panel people-overview"><MetricCard icon={<Users size={19} />} label="People across demo sites" value={totals.workers} detail="Illustrative worker count" /><MetricCard icon={<ShieldCheck size={19} />} label="Safety leads" value="3" detail="Assigned to pilot teams" /><MetricCard icon={<Bell size={19} />} label="Pending reviews" value={totals.unacknowledged} detail="Supervisor acknowledgement" /></section>
      <section className="panel people-table"><SectionTitle eyebrow="TEAM DIRECTORY" title="Site response contacts" detail="Sample names used for interface demonstration." /><div className="people-list">{roster.map((person) => <div className="people-row" key={person.name}><span className={"team-avatar " + person.color}>{person.initials}</span><span><b>{person.name}</b><small>{person.role}</small></span><small>{person.phone}</small><span className="team-presence">Active</span><button className="icon-soft" aria-label={"Contact " + person.name}><Phone size={15} /></button></div>)}</div></section>
    </main>}

    {view === "reports" && <main className="standard-page">
      <div className="page-toolbar"><div><span className="eyebrow">INSIGHTS & EXPORTS</span><h1>Reports</h1><p>Summary of current demonstration screening and protective actions.</p></div><button className="button-orange" onClick={exportReport}><Download size={15} /> Export CSV</button></div>
      <div className="report-kpis"><MetricCard icon={<MapPin size={19} />} label="Monitored sites" value={sites.length} detail="Current demo network" /><MetricCard icon={<AlertTriangle size={19} />} label="High attention" value={totals.critical} detail="Requires supervisor review" /><MetricCard icon={<ClipboardList size={19} />} label="Open actions" value={totals.open} detail="Not yet closed" /><MetricCard icon={<Users size={19} />} label="People represented" value={totals.workers} detail="Illustrative count" /></div>
      <section className="panel report-chart-panel"><SectionTitle eyebrow="RISK SCREENING" title="Site screening comparison" detail="Demonstration scores by worksite · not WBGT." /><div className="report-bars">{alerts.map((alert) => <div className="report-bar-row" key={alert.id}><span>{sites.find((site) => site.id === alert.site_id)?.name?.replace(" Demonstration Worksite","") || alert.site_id}</span><div><i className={scoreTone(alert.band)} style={{ width: alert.score + "%" }} /></div><b>{alert.score}</b></div>)}</div></section>
      <section className="panel report-actions"><SectionTitle eyebrow="ACTION LEDGER" title="Protective action status" />{alerts.map((alert) => <div className="report-action-row" key={alert.id}><span>{sites.find((site) => site.id === alert.site_id)?.name?.replace(" Demonstration Worksite","") || alert.site_id}</span><strong>{alert.actions.filter((a) => a.status === "completed").length} complete</strong><small>{openActions(alert)} open</small></div>)}</section>
    </main>}

    {view === "learning" && <main className="standard-page">
      <div className="page-toolbar"><div><span className="eyebrow">FIELD LEARNING</span><h1>Heat-safety learning</h1><p>Short, practical reminders for workers and supervisors.</p></div><span className="demo-chip">FIELD GUIDE</span></div>
      <div className="learning-grid"><article><span className="learning-icon aqua"><Droplets size={21} /></span><small>01 · HYDRATION</small><h2>Water, before thirst</h2><p>Keep cool drinking water close to the work area. Make regular hydration easy and accessible throughout the shift.</p></article><article><span className="learning-icon lime"><Sun size={21} /></span><small>02 · SHADE & REST</small><h2>Plan recovery breaks</h2><p>Identify shaded or cooled recovery spaces before work begins and make rest cycles part of the plan.</p></article><article><span className="learning-icon orange"><Activity size={21} /></span><small>03 · WORKLOAD</small><h2>Adjust strenuous tasks</h2><p>Review task timing, exposure and workload. Supervisors should respond to changing conditions and worker concerns.</p></article><article><span className="learning-icon rose"><HeartPulse size={21} /></span><small>04 · WARNING SIGNS</small><h2>Stop and get help</h2><p>Confusion, collapse, fainting or seizures require immediate emergency response and urgent medical attention.</p></article></div>
      <section className="learning-callout"><ShieldAlert size={19} /><div><strong>Important safety note</strong><p>Weather forecasts and prototype scores do not replace on-site WBGT measurement, medical advice or a site-specific heat illness prevention plan.</p></div></section>
    </main>}

    <footer className="app-footer"><span>© 2026 HeatSafe India · Field heat-risk monitoring</span><span>DEMO DATA · NOT AN ON-SITE WBGT MEASUREMENT</span></footer>
  </div>;
}

function ZapIcon() {
  return <span className="zap-mark">ϟ</span>;
}
