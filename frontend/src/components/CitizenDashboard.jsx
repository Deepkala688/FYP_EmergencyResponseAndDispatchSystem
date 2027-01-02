import { useEffect, useMemo, useState } from "react";
import { Activity, FileText, Home, MapPin, Siren, ShieldCheck, Clock3, LocateFixed, RefreshCw, CheckCircle2 } from "lucide-react";
import DashboardLayout, { EmptyState, PageHeading } from "./DashboardLayout.jsx";
import { apiRequest } from "../api.js";

const navigation = [
  { key: "overview", label: "Overview", icon: Home },
  { key: "report", label: "Report emergency", icon: FileText },
  { key: "location", label: "Location sharing", icon: MapPin },
  { key: "history", label: "My emergencies", icon: Siren }
];
const categories = ["Medical", "Fire", "Road accident", "Rescue", "Crime / security", "Natural disaster", "Other"];

function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("Location services are not supported by this browser."));
    navigator.geolocation.getCurrentPosition(
      position => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude, accuracy: Math.round(position.coords.accuracy) }),
      error => reject(new Error(error.code === 1 ? "Location permission was denied. Allow location access in your browser settings." : error.code === 2 ? "Your current location could not be determined." : "Location request timed out. Please try again.")),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
    );
  });
}
function formatDate(value) { return value ? new Date(value).toLocaleString() : "—"; }

export default function CitizenDashboard({ user, onLogout }) {
  const [active, setActive] = useState("overview");
  const [form, setForm] = useState({ category: "Medical", description: "", latitude: "", longitude: "" });
  const [location, setLocation] = useState(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [emergencies, setEmergencies] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const firstName = (user.name || user.full_name || "there").split(" ")[0];

  async function loadEmergencies() {
    setLoadingHistory(true);
    try { const data = await apiRequest("/citizen/emergencies"); setEmergencies(data.emergencies || []); }
    catch (err) { setError(err.message); }
    finally { setLoadingHistory(false); }
  }
  useEffect(() => {
    loadEmergencies();
    apiRequest("/citizen/location").then(data => {
      const saved = data.location;
      if (saved?.location_shared && saved.location_latitude != null && saved.location_longitude != null) {
        setLocation({ latitude: Number(saved.location_latitude), longitude: Number(saved.location_longitude), accuracy: null });
      }
    }).catch(() => {});
  }, []);

  async function captureLocation(target = "report") {
    setLocationLoading(true); setError(""); setNotice("");
    try {
      const coords = await getPosition();
      if (target === "report") {
        setForm(old => ({ ...old, latitude: String(coords.latitude), longitude: String(coords.longitude) }));
      } else {
        setLocation(coords);
      }
      setNotice(`Location captured (approximately ${coords.accuracy} m accuracy).`);
    } catch (err) { setError(err.message); }
    finally { setLocationLoading(false); }
  }

  async function submitEmergency(event) {
    event.preventDefault(); setError(""); setNotice("");
    if (!form.latitude || !form.longitude) { setError("Please capture your current location before submitting the report."); return; }
    setSubmitting(true);
    try {
      const result = await apiRequest("/citizen/emergencies", { method: "POST", body: JSON.stringify({ category: form.category, description: form.description.trim(), latitude: Number(form.latitude), longitude: Number(form.longitude) }) });
      setNotice(result.message || "Your emergency report has been submitted.");
      setForm({ category: "Medical", description: "", latitude: "", longitude: "" });
      await loadEmergencies(); setActive("history");
    } catch (err) { setError(err.message); }
    finally { setSubmitting(false); }
  }

  async function shareLocation() {
    setLocationLoading(true); setError(""); setNotice("");
    try {
      const coords = await getPosition();
      await apiRequest("/citizen/location", { method: "POST", body: JSON.stringify({ latitude: coords.latitude, longitude: coords.longitude }) });
      setLocation(coords); setNotice("Your current location has been shared with the response coordination system.");
    } catch (err) { setError(err.message); }
    finally { setLocationLoading(false); }
  }

  async function stopSharing() {
    setLocationLoading(true); setError(""); setNotice("");
    try { await apiRequest("/citizen/location", { method: "DELETE" }); setLocation(null); setNotice("Location sharing has been turned off."); }
    catch (err) { setError(err.message); }
    finally { setLocationLoading(false); }
  }

  const activeCount = useMemo(() => emergencies.filter(item => !["resolved", "cancelled"].includes(item.status)).length, [emergencies]);
  const commonMessages = <>{error && <div className="dashboard-error" role="alert">{error}</div>}{notice && <div className="form-message citizen-notice" role="status"><CheckCircle2 size={16}/>{notice}</div>}</>;

  function overview() { return <>
    <section className="citizen-welcome"><div><span className="eyebrow light">YOUR RESQ ACCOUNT</span><h1>Welcome, {firstName}.</h1><p>Report an emergency, share your location and follow your submitted reports.</p></div><button className="btn white" onClick={() => { setActive("report"); setError(""); setNotice(""); }}><FileText size={16}/> Report an emergency</button></section>
    <PageHeading eyebrow="OVERVIEW" title="Your overview" description="A quick summary of your emergency reports and available tools." />
    <section className="metric-grid citizen-metrics"><article className="metric-card"><span className="metric-icon red"><Siren size={18}/></span><span>Total reports</span><strong>{emergencies.length}</strong><small>Reports submitted by you</small></article><article className="metric-card"><span className="metric-icon blue"><Activity size={18}/></span><span>Active reports</span><strong>{activeCount}</strong><small>Not yet resolved or cancelled</small></article><article className="metric-card"><span className="metric-icon green"><MapPin size={18}/></span><span>Location sharing</span><strong className="metric-word">{location ? "Shared" : "Off"}</strong><small>One-time location update</small></article></section>
    <section className="citizen-action-grid"><button className="dash-panel citizen-action citizen-action-button" onClick={() => setActive("report")}><span className="action-icon"><FileText/></span><h3>Report an emergency</h3><p>Describe the incident and attach your current location.</p><span className="citizen-link">Open report form →</span></button><button className="dash-panel citizen-action citizen-action-button" onClick={() => setActive("location")}><span className="action-icon"><MapPin/></span><h3>Share your location</h3><p>Send a one-time location update to the coordination system.</p><span className="citizen-link">Manage location →</span></button></section>
    <section className="dash-panel citizen-activity"><div className="panel-heading"><div><h3>Recent activity</h3><p>Your latest emergency reports</p></div><button className="text-action" onClick={() => setActive("history")}>View all</button></div>{emergencies.length ? <div className="citizen-report-list">{emergencies.slice(0,3).map(item => <ReportRow key={item.id} item={item}/>)}</div> : <EmptyState title="No reports submitted yet" text="Your submitted emergency reports will appear here."/>}</section>
    <SafetyNotice/>
  </>; }

  function reportPage() { return <>
    <PageHeading eyebrow="EMERGENCY REPORTING" title="Report an emergency" description="Provide the incident details and the location where help is needed." />
    <section className="dash-panel citizen-form-panel"><form className="citizen-emergency-form" onSubmit={submitEmergency}>
      <label>Emergency category<select value={form.category} onChange={e => setForm(old => ({...old, category:e.target.value}))}>{categories.map(category => <option key={category}>{category}</option>)}</select></label>
      <label>Incident description<textarea value={form.description} onChange={e => setForm(old => ({...old, description:e.target.value}))} placeholder="Briefly describe what happened, the number of people involved, and any important details…" rows={5} minLength={10} maxLength={2000} required/></label>
      <div className="citizen-location-capture"><div><strong><MapPin size={17}/> Incident location</strong><small>{form.latitude && form.longitude ? `${Number(form.latitude).toFixed(5)}, ${Number(form.longitude).toFixed(5)}` : "Your current coordinates have not been captured."}</small></div><button type="button" className="btn outline" onClick={() => captureLocation("report")} disabled={locationLoading}><LocateFixed size={16}/>{locationLoading ? "Getting location…" : "Use my current location"}</button></div>
      <p className="citizen-help-text">Your browser will ask permission to access your location. The coordinates are attached to this report.</p>
      {commonMessages}
      <button className="btn red" disabled={submitting}><Siren size={16}/>{submitting ? "Submitting report…" : "Submit emergency report"}</button>
    </form></section><SafetyNotice/>
  </>; }

  function locationPage() { return <>
    <PageHeading eyebrow="LOCATION" title="Location sharing" description="Share a one-time update of your current location with the coordination system." />
    <section className="dash-panel citizen-location-panel"><div className="citizen-location-illustration"><MapPin size={27}/></div><div className="citizen-location-copy"><h3>{location ? "Location shared" : "Your location is not currently shared"}</h3><p>When you choose to share, your browser provides your current coordinates and the system stores that single location update. This does not continuously track your device.</p>{location && <small>Last captured: {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}{location.accuracy != null ? ` · accuracy approx. ${location.accuracy} m` : ""}</small>}</div><div className="citizen-location-actions"><button className="btn red" onClick={shareLocation} disabled={locationLoading}><MapPin size={16}/>{locationLoading ? "Getting location…" : "Share my current location"}</button>{location && <button className="btn outline" onClick={stopSharing} disabled={locationLoading}>Stop sharing</button>}</div></section>
    {commonMessages}<div className="location-privacy-note"><ShieldCheck size={17}/> You control when a location update is sent. The browser may ask you to allow location access.</div>
  </>; }

  function historyPage() { return <>
    <PageHeading eyebrow="YOUR REPORTS" title="My emergencies" description="Review the emergency reports submitted through your account." action={<button className="btn outline refresh-btn" onClick={loadEmergencies} disabled={loadingHistory}><RefreshCw size={15}/> Refresh</button>}/> 
    {commonMessages}
    <section className="dash-panel citizen-activity">{loadingHistory ? <EmptyState title="Loading your reports" text="Please wait while your reports are retrieved."/> : emergencies.length ? <div className="citizen-report-list">{emergencies.map(item => <ReportRow key={item.id} item={item} detailed/>)}</div> : <EmptyState title="No emergency reports yet" text="When you submit a report, it will appear here."/>}</section>
  </>; }

  return <DashboardLayout user={user} onLogout={onLogout} workspace="Citizen" pageTitle={navigation.find(item => item.key === active)?.label || "Overview"} navItems={navigation} activeNav={active} onNavigate={key => { setActive(key); setError(""); setNotice(""); }}>
    {active === "overview" && overview()}{active === "report" && reportPage()}{active === "location" && locationPage()}{active === "history" && historyPage()}
  </DashboardLayout>;
}

function ReportRow({ item, detailed = false }) { return <article className="citizen-report-row"><div className="citizen-report-icon"><Siren size={17}/></div><div className="citizen-report-main"><strong>{item.reported_category || "Emergency report"}</strong><p>{item.description}</p><small><Clock3 size={12}/> {formatDate(item.created_at)} {detailed && ` · ${Number(item.latitude).toFixed(4)}, ${Number(item.longitude).toFixed(4)}`}</small></div><span className={`citizen-status ${(item.status || "pending").toLowerCase()}`}>{(item.status || "pending").replaceAll("_", " ")}</span></article>; }
function SafetyNotice() { return <div className="safety-notice"><ShieldCheck size={18}/><span><strong>Emergency safety</strong> If you are facing an immediate real-world emergency, contact the official emergency services in your area.</span></div>; }
