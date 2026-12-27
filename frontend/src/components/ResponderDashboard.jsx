import { useCallback, useEffect, useRef, useState } from "react";
import { Activity, AlertCircle, CheckCircle2, Clock3, MapPin, Navigation, Radio, RefreshCw, ShieldCheck, Siren, Wifi, WifiOff } from "lucide-react";
import DashboardLayout, { EmptyState, PageHeading } from "./DashboardLayout.jsx";
import { apiRequest } from "../api.js";

function prettyStatus(value) {
  return String(value || "pending").replaceAll("_", " ").replace(/\b\w/g, letter => letter.toUpperCase());
}

function AssignmentCard({ assignment, onDecision, onStatus, busyId }) {
  const pending = !assignment.outcome;
  return <article className="response-assignment-card">
    <div className="assignment-topline"><div><span className="eyebrow">{pending ? "NEW DISPATCH REQUEST" : "ACTIVE RESPONSE"}</span><h3>{assignment.category || "Unclassified emergency"}</h3></div><span className={`priority-pill ${(assignment.priority || "unknown").toLowerCase()}`}>{assignment.priority || "Unclassified"} priority</span></div>
    <p className="assignment-description">{assignment.description}</p>
    <div className="assignment-meta"><span><Clock3 size={15} /> Assigned {new Date(assignment.assigned_at).toLocaleString()}</span><span><Siren size={15} /> Ref: {String(assignment.emergency_id).slice(0, 8)}</span></div>
    <div className="assignment-location"><MapPin size={17} /><div><strong>Incident location</strong><small>{Number(assignment.latitude).toFixed(5)}, {Number(assignment.longitude).toFixed(5)}</small></div><a href={`https://www.openstreetmap.org/?mlat=${assignment.latitude}&mlon=${assignment.longitude}#map=16/${assignment.latitude}/${assignment.longitude}`} target="_blank" rel="noreferrer">Open map <Navigation size={14} /></a></div>
    {pending ? <div className="assignment-actions"><button className="btn red" disabled={busyId === assignment.assignment_id} onClick={() => onDecision(assignment, "accepted")}>Accept assignment</button><button className="btn outline" disabled={busyId === assignment.assignment_id} onClick={() => onDecision(assignment, "rejected")}>Reject</button></div> : <div className="assignment-actions status-actions"><span className="accepted-label"><CheckCircle2 size={16} /> Accepted</span><button className="btn outline" disabled={busyId === assignment.assignment_id} onClick={() => onStatus(assignment, "en_route")}>En route</button><button className="btn outline" disabled={busyId === assignment.assignment_id} onClick={() => onStatus(assignment, "on_scene")}>On scene</button><button className="btn red" disabled={busyId === assignment.assignment_id} onClick={() => onStatus(assignment, "completed")}>Complete response</button></div>}
  </article>;
}

export default function ResponderDashboard({ user, onLogout }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");
  const [sharing, setSharing] = useState(false);
  const [locationState, setLocationState] = useState("Location sharing is off");
  const [lastLocation, setLastLocation] = useState(null);
  const watchId = useRef(null);
  const lastSentAt = useRef(0);

  const loadDashboard = useCallback(async () => {
    setLoading(true); setError("");
    try { setData(await apiRequest("/responders/me/dashboard")); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);

  async function changeAvailability(event) {
    const availability = event.target.value;
    setNotice(""); setError("");
    try {
      await apiRequest("/responders/availability", { method: "PATCH", body: JSON.stringify({ availability }) });
      setNotice(`Your availability is now ${availability}.`); await loadDashboard();
    } catch (err) { setError(err.message); }
  }

  async function decide(assignment, decision) {
    let reason = "";
    if (decision === "rejected") {
      reason = window.prompt("Optional: tell dispatch why you are rejecting this assignment.") || "";
    }
    setBusyId(assignment.assignment_id); setError(""); setNotice("");
    try {
      const result = await apiRequest(`/responders/assignments/${assignment.assignment_id}/decision`, { method: "POST", body: JSON.stringify({ decision, reason }) });
      setNotice(result.message); await loadDashboard();
    } catch (err) { setError(err.message); }
    finally { setBusyId(""); }
  }

  async function updateStatus(assignment, status) {
    setBusyId(assignment.assignment_id); setError(""); setNotice("");
    try {
      const result = await apiRequest(`/responders/assignments/${assignment.assignment_id}/status`, { method: "POST", body: JSON.stringify({ status }) });
      setNotice(result.message); await loadDashboard();
    } catch (err) { setError(err.message); }
    finally { setBusyId(""); }
  }

  function stopLocationSharing() {
    if (watchId.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null; setSharing(false); setLocationState("Location sharing is off");
  }

  function startLocationSharing() {
    if (!navigator.geolocation) { setError("This browser does not support location sharing."); return; }
    if (!window.isSecureContext) { setError("Location sharing requires HTTPS or localhost."); return; }
    setError(""); setLocationState("Waiting for GPS permission…");
    watchId.current = navigator.geolocation.watchPosition(async position => {
      const latitude = position.coords.latitude;
      const longitude = position.coords.longitude;
      setLastLocation({ latitude, longitude, at: new Date() });
      setLocationState("Location available · updating server");
      if (Date.now() - lastSentAt.current < 15000) return;
      lastSentAt.current = Date.now();
      try {
        await apiRequest("/responders/location", { method: "POST", body: JSON.stringify({ latitude, longitude }) });
        setLocationState("Location shared with dispatch");
      } catch (err) { setLocationState(err.message); }
    }, geoError => {
      setLocationState(geoError.code === 1 ? "Location permission denied" : "Could not read device location");
      setError("Location could not be shared. Check browser location permission and try again.");
      stopLocationSharing();
    }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 });
    setSharing(true);
  }

  useEffect(() => () => {
    if (watchId.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchId.current);
  }, []);

  const responder = data?.responder || {};
  const assignments = data?.assignments || [];
  const pending = assignments.filter(item => !item.outcome);
  const active = assignments.filter(item => item.outcome === "accepted");
  const firstName = (user.name || user.full_name || "Responder").split(" ")[0];

  return <DashboardLayout user={user} onLogout={onLogout} workspace="Responder">
    <PageHeading eyebrow="RESPONDER WORKSPACE" title={`Welcome, ${firstName}.`} description="Review dispatch requests, update your response progress and share your location when on duty." action={<button className="btn outline refresh-btn" onClick={loadDashboard} disabled={loading}><RefreshCw size={15} /> Refresh</button>} />
    {error && <div className="dashboard-error" role="alert"><AlertCircle size={16} /> {error}</div>}
    {notice && <div className="form-message responder-notice"><CheckCircle2 size={17} /> {notice}</div>}

    <section className="responder-control-panel">
      <div><span className="eyebrow light">DUTY STATUS</span><h2>Stay ready to respond.</h2><p>Dispatch can consider you for new assignments when you are available.</p></div>
      <label className="availability-control-connected">Availability<select value={responder.availability || "unavailable"} onChange={changeAvailability} disabled={loading || active.length > 0}><option value="available">Available</option><option value="unavailable">Unavailable</option><option value="busy" disabled>Busy (active assignment)</option></select><small>{active.length ? "Complete your active assignment before changing availability." : "Changes are saved to your account."}</small></label>
    </section>

    <section className="metric-grid responder-metrics-connected">
      <article className="metric-card"><span className="metric-icon red"><Siren size={18} /></span><span>New assignments</span><strong>{loading ? "…" : data?.counts?.pending ?? 0}</strong><small>Waiting for your decision</small></article>
      <article className="metric-card"><span className="metric-icon blue"><Activity size={18} /></span><span>Active responses</span><strong>{loading ? "…" : data?.counts?.active ?? 0}</strong><small>Accepted assignments</small></article>
      <article className="metric-card"><span className="metric-icon green"><Radio size={18} /></span><span>Availability</span><strong className="metric-word">{prettyStatus(responder.availability || "unavailable")}</strong><small>Saved in PostgreSQL</small></article>
      <article className="metric-card"><span className={`metric-icon ${sharing ? "green" : "rose"}`}>{sharing ? <Wifi size={18} /> : <WifiOff size={18} />}</span><span>Location sharing</span><strong className="metric-word">{sharing ? "On" : "Off"}</strong><small>{locationState}</small></article>
    </section>

    <section className="dash-panel location-sharing-panel" id="location">
      <div className="panel-heading"><div><h3><MapPin size={18} /> Live location sharing</h3><p>Your browser location is sent to the server while sharing is enabled.</p></div><span className={`tracking-pill ${sharing ? "tracking-on" : ""}`}>{sharing ? "SHARING" : "STOPPED"}</span></div>
      <div className="location-sharing-content"><div><strong>{lastLocation ? `${lastLocation.latitude.toFixed(5)}, ${lastLocation.longitude.toFixed(5)}` : "No recent location"}</strong><small>{lastLocation ? `Last browser update: ${lastLocation.at.toLocaleTimeString()}` : "Allow location permission to share your position."}</small></div><button className={`btn ${sharing ? "outline" : "red"}`} onClick={sharing ? stopLocationSharing : startLocationSharing}>{sharing ? <WifiOff size={16} /> : <MapPin size={16} />}{sharing ? "Stop sharing" : "Start sharing location"}</button></div>
      <p className="location-privacy-note"><ShieldCheck size={15} /> Location is shared only after you turn it on. Keep this page open while sharing. This prototype does not provide background tracking.</p>
    </section>

    <section className="assignment-section" id="assignments"><div className="assignment-section-heading"><div><span className="eyebrow">DISPATCH WORK QUEUE</span><h2>Your assignments</h2><p>Accept or reject new dispatch requests, then update your progress.</p></div><span className="assignment-count">{assignments.length} active item{assignments.length === 1 ? "" : "s"}</span></div>
      {loading ? <EmptyState title="Loading assignments" text="Retrieving your assignments from the server." /> : assignments.length ? <div className="response-assignment-list">{assignments.map(assignment => <AssignmentCard key={assignment.assignment_id} assignment={assignment} onDecision={decide} onStatus={updateStatus} busyId={busyId} />)}</div> : <EmptyState title="No assignments at the moment" text="When an administrator or dispatch process assigns an emergency to you, it will appear here." />}
    </section>
    <div className="safety-notice"><ShieldCheck size={18} /><span><strong>Prototype safety note</strong> Use this interface with simulated data only. It is not connected to real emergency services and does not replace official dispatch procedures.</span></div>
  </DashboardLayout>;
}
