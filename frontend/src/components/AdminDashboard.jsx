import { useEffect, useState } from "react";
import {
  Activity,
  RefreshCw,
  Siren,
  Users,
  Zap,
  UserPlus,
  Mail,
  CheckCircle2,
  Home,
} from "lucide-react";
import { apiRequest } from "../api.js";
import DashboardLayout, { EmptyState, PageHeading } from "./DashboardLayout.jsx";

function MetricCard({ icon: Icon, label, value, note, tone = "red" }) {
  return (
    <article className="metric-card">
      <div className={`metric-icon ${tone}`}><Icon size={18} /></div>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </article>
  );
}

const capabilityOptions = [
  "Medical",
  "Fire",
  "Rescue",
  "Police",
  "Ambulance",
  "Disaster response",
];

const adminNavItems = [
  { key: "overview", label: "Overview", icon: Home },
  { key: "emergencies", label: "Emergencies", icon: Siren },
  { key: "responders", label: "Responders", icon: Users },
];

export default function AdminDashboard({ user, onLogout }) {
  const [activeNav, setActiveNav] = useState("overview");
  const [summary, setSummary] = useState(null);
  const [responders, setResponders] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    responderType: "Ambulance",
    capabilities: ["Medical", "Ambulance"],
  });
  const [notice, setNotice] = useState("");
  const [activationUrl, setActivationUrl] = useState("");

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const [summaryData, responderData] = await Promise.all([
        apiRequest("/dashboard/summary"),
        apiRequest("/admin/responders"),
      ]);
      setSummary(summaryData);
      setResponders(responderData.responders || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function toggleCapability(value) {
    setForm((old) => ({
      ...old,
      capabilities: old.capabilities.includes(value)
        ? old.capabilities.filter((item) => item !== value)
        : [...old.capabilities, value],
    }));
  }

  async function createResponder(event) {
    event.preventDefault();
    setSaving(true);
    setNotice("");
    setActivationUrl("");
    setError("");

    try {
      const result = await apiRequest("/admin/responders", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setNotice(result.message);
      setActivationUrl(result.developmentActivationUrl || "");
      setForm({
        fullName: "",
        email: "",
        phone: "",
        responderType: "Ambulance",
        capabilities: ["Medical", "Ambulance"],
      });
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const emergencies = summary?.emergencies || {};
  const responderStats = summary?.responders || {};
  const recent = summary?.recent || [];
  const firstName = (user.name || user.full_name || "Administrator").split(" ")[0];

  const pageDetails = {
    overview: {
      eyebrow: "ADMINISTRATION",
      title: `Good day, ${firstName}.`,
      description: "Here is an overview of your emergency response workspace.",
    },
    emergencies: {
      eyebrow: "INCIDENT MANAGEMENT",
      title: "Emergencies",
      description: "Review the latest emergency reports and their current status.",
    },
    responders: {
      eyebrow: "TEAM MANAGEMENT",
      title: "Responders",
      description: "Create responder accounts and review responder availability.",
    },
  };

  const currentPage = pageDetails[activeNav];

  return (
    <DashboardLayout
      user={user}
      onLogout={onLogout}
      workspace="Administrator"
      navItems={adminNavItems}
      activeNav={activeNav}
      onNavigate={setActiveNav}
      pageTitle={currentPage.title}
    >
      <PageHeading
        eyebrow={currentPage.eyebrow}
        title={currentPage.title}
        description={currentPage.description}
        action={
          <button className="btn outline refresh-btn" onClick={loadData} disabled={loading}>
            <RefreshCw size={15} /> Refresh data
          </button>
        }
      />

      {error && (
        <div className="dashboard-error" role="alert">
          {error} — Check that the server and database are running.
        </div>
      )}

      {activeNav === "overview" && (
        <section className="metric-grid">
          <MetricCard
            icon={Siren}
            label="Active emergencies"
            value={loading ? "…" : emergencies.active ?? 0}
            note="Not resolved or cancelled"
            tone="red"
          />
          <MetricCard
            icon={Zap}
            label="Critical emergencies"
            value={loading ? "…" : emergencies.critical ?? 0}
            note="Require urgent review"
            tone="rose"
          />
          <MetricCard
            icon={Users}
            label="Available responders"
            value={loading ? "…" : responderStats.available ?? 0}
            note={`${responderStats.busy ?? 0} currently busy`}
            tone="green"
          />
          <MetricCard
            icon={Activity}
            label="Reports today"
            value={loading ? "…" : emergencies.today ?? 0}
            note="Created today"
            tone="blue"
          />
        </section>
      )}

      {activeNav === "emergencies" && (
        <section className="dash-panel wide-panel" id="emergencies">
          <div className="panel-heading">
            <div>
              <h3>Emergency reports</h3>
              <p>Latest emergency reports and their current status.</p>
            </div>
          </div>
          {recent.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>INCIDENT ID</th>
                    <th>CATEGORY</th>
                    <th>PRIORITY</th>
                    <th>STATUS</th>
                    <th>REPORTED</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((item) => (
                    <tr key={item.id}>
                      <td className="id-cell">{String(item.id).slice(0, 8)}</td>
                      <td>{item.category || "Unclassified"}</td>
                      <td>
                        <span className={`priority-pill ${(item.priority || "unknown").toLowerCase()}`}>
                          {item.priority || "Unclassified"}
                        </span>
                      </td>
                      <td>{item.status}</td>
                      <td>{new Date(item.created_at).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title={loading ? "Loading emergency reports" : "No emergency reports yet"}
              text="New emergency reports will appear here."
            />
          )}
        </section>
      )}

      {activeNav === "responders" && (
        <>
          <section className="dash-panel admin-responder-manager" id="responders">
            <div className="panel-heading">
              <div>
                <h3><UserPlus size={18} /> Add a responder</h3>
                <p>Create a responder profile and send a secure account activation invitation.</p>
              </div>
            </div>
            <form className="responder-create-form" onSubmit={createResponder}>
              <label>
                Full name
                <input
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="Responder full name"
                  required
                />
              </label>
              <label>
                Email address
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="responder@example.com"
                  required
                />
              </label>
              <label>
                Phone number
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="Optional contact number"
                />
              </label>
              <label>
                Responder type
                <select
                  value={form.responderType}
                  onChange={(e) => setForm({ ...form, responderType: e.target.value })}
                >
                  <option>Ambulance</option>
                  <option>Medical team</option>
                  <option>Fire service</option>
                  <option>Police</option>
                  <option>Rescue team</option>
                  <option>Disaster response</option>
                  <option>Other</option>
                </select>
              </label>
              <fieldset className="capability-field">
                <legend>Capabilities</legend>
                <div className="capability-options">
                  {capabilityOptions.map((option) => (
                    <label key={option}>
                      <input
                        type="checkbox"
                        checked={form.capabilities.includes(option)}
                        onChange={() => toggleCapability(option)}
                      />
                      {option}
                    </label>
                  ))}
                </div>
              </fieldset>
              <button className="btn red" disabled={saving}>
                <UserPlus size={16} />
                {saving ? "Creating account…" : "Create responder & send invitation"}
              </button>
            </form>
            {notice && (
              <div className="form-message admin-notice">
                <CheckCircle2 size={17} />
                <span>
                  {notice}
                  {activationUrl && (
                    <>
                      <br />
                      <strong>Development activation link:</strong> <a href={activationUrl}>{activationUrl}</a>
                      <br />
                      <small>SMTP is not configured. This link is shown only for local development.</small>
                    </>
                  )}
                </span>
              </div>
            )}
            <div className="admin-email-note">
              <Mail size={16} /> In production, configure SMTP so the responder receives the activation email directly. The system never emails a permanent password.
            </div>
          </section>

          <section className="dash-panel responder-list-panel">
            <div className="panel-heading">
              <div>
                <h3>Registered responders</h3>
                <p>Responder accounts and their current availability.</p>
              </div>
              <span className="live-label">{responders.length} ACCOUNTS</span>
            </div>
            {responders.length ? (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>RESPONDER</th>
                      <th>TYPE</th>
                      <th>CAPABILITIES</th>
                      <th>AVAILABILITY</th>
                      <th>ACCOUNT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {responders.map((item) => (
                      <tr key={item.responder_id}>
                        <td>
                          <strong>{item.full_name}</strong>
                          <small className="table-subline">
                            {item.email}{item.phone ? ` · ${item.phone}` : ""}
                          </small>
                        </td>
                        <td>{item.responder_type}</td>
                        <td>{(item.capabilities || []).join(", ") || "—"}</td>
                        <td>
                          <span className={`availability-pill ${item.availability}`}>
                            {item.availability}
                          </span>
                        </td>
                        <td>{item.is_active ? "Activated" : "Invitation pending"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title={loading ? "Loading responder accounts" : "No responders added yet"}
                text="Use the form above to create the first responder account."
              />
            )}
          </section>
        </>
      )}
    </DashboardLayout>
  );
}
