import { useEffect, useState } from "react";
import { Activity, RefreshCw, Siren, Users, Zap, UserRound, ShieldCheck } from "lucide-react";
import { apiRequest } from "../api.js";
import DashboardLayout, { EmptyState, PageHeading } from "./DashboardLayout.jsx";

function MetricCard({ icon: Icon, label, value, note, tone = "red" }) {
  return <article className="metric-card"><div className={`metric-icon ${tone}`}><Icon size={18} /></div><span>{label}</span><strong>{value}</strong><small>{note}</small></article>;
}

export default function AdminDashboard({ user, onLogout }) {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadSummary() {
    setLoading(true); setError("");
    try { const result = await apiRequest("/dashboard/summary"); setSummary(result); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { loadSummary(); }, []);

  const emergencies = summary?.emergencies || {};
  const responders = summary?.responders || {};
  const recent = summary?.recent || [];
  const firstName = (user.name || user.full_name || "Administrator").split(" ")[0];

  return <DashboardLayout user={user} onLogout={onLogout} workspace="Administrator">
    <PageHeading eyebrow="ADMINISTRATION" title={`Good day, ${firstName}.`} description="Here is an overview of your emergency response workspace." action={<button className="btn outline refresh-btn" onClick={loadSummary} disabled={loading}><RefreshCw size={15} /> Refresh data</button>} />
    {error && <div className="dashboard-error">{error} — Check that the backend and PostgreSQL are running.</div>}
    <section className="metric-grid">
      <MetricCard icon={Siren} label="Active emergencies" value={loading ? "…" : emergencies.active ?? 0} note="Not resolved or cancelled" tone="red" />
      <MetricCard icon={Zap} label="Critical emergencies" value={loading ? "…" : emergencies.critical ?? 0} note="Require urgent review" tone="rose" />
      <MetricCard icon={Users} label="Available responders" value={loading ? "…" : responders.available ?? 0} note={`${responders.busy ?? 0} currently busy`} tone="green" />
      <MetricCard icon={Activity} label="Reports today" value={loading ? "…" : emergencies.today ?? 0} note="Created today in database" tone="blue" />
    </section>
    <section className="dashboard-panels"><article className="dash-panel wide-panel"><div className="panel-heading"><div><h3>Recent emergency reports</h3><p>Latest reports recorded in the database</p></div><span className="live-label">DATABASE DATA</span></div>
      {recent.length ? <div className="table-scroll"><table><thead><tr><th>INCIDENT ID</th><th>CATEGORY</th><th>PRIORITY</th><th>STATUS</th><th>REPORTED</th></tr></thead><tbody>{recent.map(item => <tr key={item.id}><td className="id-cell">{String(item.id).slice(0, 8)}</td><td>{item.category || "Unclassified"}</td><td><span className={`priority-pill ${(item.priority || "unknown").toLowerCase()}`}>{item.priority || "Unclassified"}</span></td><td>{item.status}</td><td>{new Date(item.created_at).toLocaleString()}</td></tr>)}</tbody></table></div> : <EmptyState title={loading ? "Loading emergency reports" : "No emergency reports yet"} text={loading ? "The dashboard is retrieving data." : "New reports will appear here after the emergency reporting feature is connected."} />}
    </article>
    <article className="dash-panel snapshot-panel"><div className="panel-heading"><div><h3>System snapshot</h3><p>Current database connection overview</p></div></div><div className="snapshot-row"><UserRound /><div><strong>PostgreSQL</strong><small>Application database</small></div></div><div className="snapshot-row"><Users /><div><strong>{responders.available ?? "—"}</strong><small>Available responders</small></div></div><div className="snapshot-row"><ShieldCheck /><div><strong>Role protected</strong><small>Administrator workspace</small></div></div><div className="snapshot-foot">Dashboard statistics are loaded from the backend API. Empty tables are expected until records are added.</div></article></section>
  </DashboardLayout>;
}
