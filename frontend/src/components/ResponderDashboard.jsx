import { useState } from "react";
import { MapPin, Siren, ShieldCheck, Clock3, Radio } from "lucide-react";
import DashboardLayout, { EmptyState, PageHeading } from "./DashboardLayout.jsx";

export default function ResponderDashboard({ user, onLogout }) {
  const [availability, setAvailability] = useState("Unavailable");
  const name = (user.name || user.full_name || "Responder").split(" ")[0];
  return <DashboardLayout user={user} onLogout={onLogout} workspace="Responder">
    <section className="responder-welcome"><div><span className="eyebrow light">RESPONDER WORKSPACE</span><h1>Welcome, {name}.</h1><p>Review your response assignments and keep your availability up to date.</p></div><div className="availability-control"><label htmlFor="availability">Availability</label><select id="availability" value={availability} onChange={e => setAvailability(e.target.value)}><option>Unavailable</option><option>Available</option><option>Busy</option></select><small>Display-only preview until responder API is connected</small></div></section>
    <PageHeading eyebrow="RESPONSE OVERVIEW" title="Your assignments" description="A workspace for reviewing dispatch requests and updating response progress." />
    <section className="metric-grid responder-metrics"><article className="metric-card"><span className="metric-icon red"><Siren size={18} /></span><span>Pending assignments</span><strong>—</strong><small>Awaiting dispatch integration</small></article><article className="metric-card"><span className="metric-icon blue"><Clock3 size={18} /></span><span>Active responses</span><strong>—</strong><small>Awaiting assignment workflow</small></article><article className="metric-card"><span className="metric-icon green"><MapPin size={18} /></span><span>Location sharing</span><strong>Not active</strong><small>Tracking feature planned</small></article><article className="metric-card"><span className="metric-icon rose"><Radio size={18} /></span><span>Availability</span><strong>{availability}</strong><small>Local interface preview only</small></article></section>
    <section className="dash-panel responder-assignment"><div className="panel-heading"><div><h3>Dispatch assignments</h3><p>Requests sent to your responder account</p></div></div><EmptyState title="No assignments available" text="When the dispatch engine is implemented, new assignments will appear here for you to accept or reject." /></section>
    <div className="safety-notice"><ShieldCheck size={18} /><span><strong>Prototype notice</strong> Availability changes on this screen are temporary and are not saved to the database yet.</span></div>
  </DashboardLayout>;
}
