import { useState } from "react";
import { Routes, Route, Navigate, Link, useNavigate } from "react-router-dom";
import { ShieldCheck, Activity, LockKeyhole, Mail, UserRound, ArrowRight } from "lucide-react";
import { apiRequest } from "./api.js";

function Brand({ small = false }) {
  return <div className={`brand ${small ? "brand-small" : ""}`}>
    <span className="brand-mark"><Activity size={21} strokeWidth={2.6} /></span>
    <span>RESPONDA<span className="brand-dot">.</span></span>
  </div>;
}

function AuthLayout({ children, heading, subheading, footer }) {
  return <main className="auth-page">
    <section className="auth-intro">
      <Brand />
      <div className="intro-copy">
        <span className="eyebrow light">EMERGENCY RESPONSE COORDINATION</span>
        <h1>Better coordination.<br />Faster response.</h1>
        <p>A unified platform concept for reporting incidents, coordinating responders and monitoring emergency activity.</p>
        <div className="intro-points">
          <div><ShieldCheck size={18} /> Secure role-based access</div>
          <div><Activity size={18} /> Coordinated incident monitoring</div>
        </div>
      </div>
      <p className="intro-foot">Academic prototype · Not connected to real emergency services</p>
    </section>
    <section className="auth-panel">
      <div className="auth-card">
        <div className="mobile-brand"><Brand /></div>
        <span className="eyebrow">WELCOME</span>
        <h2>{heading}</h2>
        <p className="muted">{subheading}</p>
        {children}
        <div className="auth-footer">{footer}</div>
      </div>
    </section>
  </main>;
}

function Login({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function submit(e) {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      const data = await apiRequest("/auth/login", {
        method: "POST", body: JSON.stringify({ email, password })
      });
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      onLogin(data.user);
      navigate("/dashboard");
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return <AuthLayout heading="Sign in to your account" subheading="Enter your details to continue to the coordination portal."
    footer={<>New to Responda? <Link to="/register">Create an account</Link></>}>
    <form onSubmit={submit} className="auth-form">
      <label>Email address</label>
      <div className="input-wrap"><Mail size={18} /><input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required /></div>
      <label>Password</label>
      <div className="input-wrap"><LockKeyhole size={18} /><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" required /></div>
      {error && <p className="form-error">{error}</p>}
      <button className="primary-btn" disabled={busy}>{busy ? "Signing in..." : "Sign in"} <ArrowRight size={17} /></button>
    </form>
  </AuthLayout>;
}

function Register() {
  const [form, setForm] = useState({ fullName:"", email:"", password:"", confirm:"" });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  function update(e) { setForm({...form, [e.target.name]:e.target.value}); }

  async function submit(e) {
    e.preventDefault(); setError(""); setSuccess("");
    if (form.password !== form.confirm) return setError("Passwords do not match.");
    setBusy(true);
    try {
      const data = await apiRequest("/auth/register", {
        method:"POST", body:JSON.stringify({fullName:form.fullName,email:form.email,password:form.password})
      });
      setSuccess(data.message);
      setTimeout(() => navigate("/login"), 900);
    } catch(err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return <AuthLayout heading="Create your account" subheading="Register to access the emergency reporting platform."
    footer={<>Already registered? <Link to="/login">Sign in</Link></>}>
    <form onSubmit={submit} className="auth-form">
      <label>Full name</label>
      <div className="input-wrap"><UserRound size={18} /><input name="fullName" value={form.fullName} onChange={update} placeholder="Your full name" required /></div>
      <label>Email address</label>
      <div className="input-wrap"><Mail size={18} /><input type="email" name="email" value={form.email} onChange={update} placeholder="you@example.com" required /></div>
      <label>Password</label>
      <div className="input-wrap"><LockKeyhole size={18} /><input type="password" name="password" minLength="8" value={form.password} onChange={update} placeholder="At least 8 characters" required /></div>
      <label>Confirm password</label>
      <div className="input-wrap"><LockKeyhole size={18} /><input type="password" name="confirm" value={form.confirm} onChange={update} placeholder="Re-enter password" required /></div>
      <p className="small-note">Public registration creates a citizen account. Responder and administrator accounts are created through controlled administration.</p>
      {error && <p className="form-error">{error}</p>}
      {success && <p className="form-success">{success}</p>}
      <button className="primary-btn" disabled={busy}>{busy ? "Creating account..." : "Create account"} <ArrowRight size={17} /></button>
    </form>
  </AuthLayout>;
}

function Protected({ user, children }) {
  return user ? children : <Navigate to="/login" replace />;
}

const sampleIncidents = [
  { id:"ER-1024", type:"Road accident", location:"New Road, Kathmandu", priority:"Critical", status:"Dispatching", time:"2 min ago" },
  { id:"ER-1023", type:"Medical emergency", location:"Lazimpat, Kathmandu", priority:"High", status:"Responder assigned", time:"8 min ago" },
  { id:"ER-1022", type:"Fire", location:"Baneshwor, Kathmandu", priority:"Medium", status:"Under review", time:"14 min ago" },
  { id:"ER-1021", type:"Medical emergency", location:"Patan, Lalitpur", priority:"Low", status:"Resolved", time:"31 min ago" }
];

function Dashboard({ user, onLogout }) {
  const isAdmin = user?.role === "admin";
  const [active, setActive] = useState("Overview");
  const menu = ["Overview", "Emergency reports", "Responders", "Dispatch history", "Analytics", "Settings"];
  return <div className="dashboard-shell">
    <aside className="sidebar">
      <Brand />
      <div className="side-label">WORKSPACE</div>
      <nav>{menu.map((item,i)=><button key={item} className={active===item?"nav-item selected":"nav-item"} onClick={()=>setActive(item)}>
        <span className="nav-symbol">{["▦","⌕","◉","↗","▥","⚙"][i]}</span>{item}
      </button>)}</nav>
      <div className="sidebar-bottom">
        <div className="prototype-note"><span className="status-dot"></span> Prototype environment</div>
        <div className="profile-mini"><div className="avatar">{(user?.name||"U").slice(0,1).toUpperCase()}</div><div><strong>{user?.name}</strong><span>{user?.role}</span></div></div>
        <button className="logout-btn" onClick={onLogout}>Sign out</button>
      </div>
    </aside>
    <main className="dashboard-main">
      <header className="topbar">
        <div><span className="breadcrumb">Workspace /</span><strong>{active}</strong></div>
        <div className="topbar-right"><span className="system-status"><span className="status-dot"></span> System online</span><div className="avatar">{(user?.name||"U").slice(0,1).toUpperCase()}</div></div>
      </header>
      <div className="content-area">
        <div className="page-heading"><div><span className="eyebrow">CONTROL CENTRE</span><h1>{active}</h1><p>Monitor emergency activity and coordinate response operations.</p></div><span className="date-chip">DEMO DATA · {new Date().toLocaleDateString()}</span></div>
        {!isAdmin && <div className="info-banner">You are signed in as a citizen. This dashboard is a presentation preview; citizen emergency reporting will be added in the next development increment.</div>}
        <section className="stat-grid">
          <Stat title="Active emergencies" value="12" change="3 require attention" icon="!" tone="red" />
          <Stat title="Critical priority" value="03" change="Immediate review" icon="+" tone="rose" />
          <Stat title="Available responders" value="08" change="Across 3 responder types" icon="✓" tone="green" />
          <Stat title="Resolved today" value="24" change="Sample overview metric" icon="↗" tone="blue" />
        </section>
        <section className="dashboard-grid">
          <div className="panel incident-panel">
            <div className="panel-head"><div><h3>Recent emergency reports</h3><p>Latest incident activity in the prototype</p></div><button className="text-btn" onClick={()=>setActive("Emergency reports")}>View all <ArrowRight size={15}/></button></div>
            <div className="table-scroll"><table><thead><tr><th>INCIDENT</th><th>LOCATION</th><th>PRIORITY</th><th>STATUS</th><th>REPORTED</th></tr></thead>
              <tbody>{sampleIncidents.map(item=><tr key={item.id}><td><strong>{item.id}</strong><span className="cell-sub">{item.type}</span></td><td>{item.location}</td><td><span className={`priority ${item.priority.toLowerCase()}`}>{item.priority}</span></td><td>{item.status}</td><td className="muted">{item.time}</td></tr>)}</tbody></table></div>
          </div>
          <div className="panel responder-panel">
            <div className="panel-head"><div><h3>Responder availability</h3><p>Sample resource status</p></div></div>
            <div className="resource-row"><div className="resource-icon">AM</div><div className="resource-copy"><strong>Medical team</strong><span>Ambulance responders</span></div><b>04</b><span className="available-tag">Available</span></div>
            <div className="resource-row"><div className="resource-icon">FR</div><div className="resource-copy"><strong>Fire and rescue</strong><span>Fire response team</span></div><b>02</b><span className="available-tag">Available</span></div>
            <div className="resource-row"><div className="resource-icon">PS</div><div className="resource-copy"><strong>Police support</strong><span>Security responders</span></div><b>02</b><span className="available-tag">Available</span></div>
            <div className="resource-foot">Availability values are illustrative until responder management is connected.</div>
          </div>
        </section>
        <section className="lower-grid">
          <div className="panel map-panel"><div className="panel-head"><div><h3>Incident overview</h3><p>Map integration will be added in the location module</p></div></div><div className="map-placeholder"><div className="map-grid"></div><div className="map-pin pin-one">!</div><div className="map-pin pin-two">!</div><div className="map-pin pin-three">!</div><div className="map-caption">MAP PREVIEW PLACEHOLDER</div></div></div>
          <div className="panel activity-panel"><div className="panel-head"><div><h3>System activity</h3><p>Example coordination events</p></div></div>
            <div className="timeline"><div className="timeline-item"><span className="timeline-dot red-dot"></span><div><strong>Critical incident reported</strong><p>Road accident · New Road</p><small>2 minutes ago</small></div></div><div className="timeline-item"><span className="timeline-dot green-dot"></span><div><strong>Responder availability updated</strong><p>Medical team · Available</p><small>9 minutes ago</small></div></div><div className="timeline-item"><span className="timeline-dot blue-dot"></span><div><strong>Incident marked resolved</strong><p>Medical emergency · Patan</p><small>31 minutes ago</small></div></div></div>
          </div>
        </section>
        <p className="dashboard-disclaimer">Demonstration interface only. Figures and incident records are sample data and do not represent live emergency activity.</p>
      </div>
    </main>
  </div>;
}

function Stat({title,value,change,icon,tone}) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><span>{title}</span><strong>{value}</strong><small>{change}</small></div>;
}

export default function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("user")); } catch { return null; }
  });
  function logout() { localStorage.removeItem("token"); localStorage.removeItem("user"); setUser(null); }
  return <Routes>
    <Route path="/login" element={<Login onLogin={setUser} />} />
    <Route path="/register" element={<Register />} />
    <Route path="/dashboard" element={<Protected user={user}><Dashboard user={user} onLogout={logout}/></Protected>} />
    <Route path="*" element={<Navigate to={user ? "/dashboard" : "/login"} replace />} />
  </Routes>;
}
