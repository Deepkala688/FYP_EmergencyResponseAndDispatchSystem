import { useState } from "react";
import { Link, Navigate, Route, Routes, useNavigate, useLocation } from "react-router-dom";
import {
  Activity, ArrowRight, CheckCircle2, Eye, EyeOff, FileText,
  LockKeyhole, Mail, MapPin, ShieldCheck, Siren, Users, Zap
} from "lucide-react";
import { apiRequest, clearSession, getStoredUser, getStoredToken, saveSession } from "./api.js";
import AdminDashboard from "./components/AdminDashboard.jsx";
import CitizenDashboard from "./components/CitizenDashboard.jsx";
import ResponderDashboard from "./components/ResponderDashboard.jsx";

function Brand() {
  return <Link className="brand" to="/"><span className="brand-icon"><Siren size={20} /></span><span>ResQ<span className="brand-dot">.</span></span></Link>;
}

function Landing() {
  const features = [
    { icon: <FileText />, title: "Emergency reporting", text: "Capture incident details and location information in one place." },
    { icon: <Zap />, title: "AI-assisted assessment", text: "Support incident categorisation and priority assessment." },
    { icon: <Users />, title: "Responder coordination", text: "Review responder availability and coordinate assignments." }
  ];
  return <div className="landing">
    <header className="public-nav"><Brand /><nav><a href="#features">Features</a><a href="#about">About</a></nav><div><Link className="btn outline" to="/login">Log in</Link><Link className="btn red" to="/register">Create account <ArrowRight size={16} /></Link></div></header>
    <section className="hero"><div className="hero-copy"><span className="eyebrow">SMARTER EMERGENCY COORDINATION</span><h1>When every second matters, <em>coordination saves lives.</em></h1><p>A unified platform designed to support emergency reporting, responder coordination and informed dispatch decisions.</p><div className="hero-actions"><Link className="btn red large" to="/register">Get started <ArrowRight size={17} /></Link><Link className="btn outline large" to="/login">Sign in</Link></div><small className="safe-note"><ShieldCheck size={16} /> Designed for coordinated emergency response</small></div>
      <div className="hero-art"><div className="map-card"><div className="map-top"><b>RESPONSE OVERVIEW</b><span>PLATFORM CONCEPT</span></div><div className="fake-map"><span className="pin p1"><MapPin /></span><span className="pin p2"><MapPin /></span><span className="pin p3"><MapPin /></span><i className="route-line" /></div><div className="map-bottom"><Activity /><div><b>One coordinated view</b><small>Reports · Responders · Updates</small></div></div></div></div>
    </section>
    <section className="features" id="features"><span className="eyebrow">ONE CONNECTED WORKFLOW</span><h2>Tools that support every step.</h2><div className="feature-grid">{features.map(item => <article className="feature-card" key={item.title}><span>{item.icon}</span><h3>{item.title}</h3><p>{item.text}</p></article>)}</div></section>
    <section className="cta" id="about"><div><h2>One platform. A clearer response workflow.</h2><p>An academic prototype for emergency coordination.</p></div><Link className="btn white" to="/register">Create your account <ArrowRight size={16} /></Link></section>
    <footer><Brand /><span>Academic prototype · Not connected to real emergency services</span><span>© {new Date().getFullYear()} ResQ</span></footer>
  </div>;
}

function AuthLayout({ mode, children, title, description, eyebrow }) {
  const register = mode === "register";
  return <div className="auth-layout"><aside className="auth-banner"><Brand /><div><span className="eyebrow light">RESQ · EMERGENCY COORDINATION</span><h1>{register ? "Be part of a more connected response." : "A coordinated response starts here."}</h1><p>Access a role-based workspace designed to support emergency response coordination.</p><ul><li><CheckCircle2 /> Clear, role-based workspace</li><li><CheckCircle2 /> Connected response information</li><li><CheckCircle2 /> Designed for timely coordination</li></ul></div><small>Academic prototype · ResQ Emergency Response System</small></aside>
    <main className="auth-main"><Link className="back-link" to="/">← Back to home</Link><div className="auth-card"><div className="mobile-brand"><Brand /></div><span className="eyebrow">{eyebrow || (register ? "GET STARTED" : "WELCOME BACK")}</span><h2>{title || (register ? "Create your account" : "Sign in to ResQ")}</h2><p className="sub">{description || (register ? "Enter your details to create a citizen account." : "Enter your details to continue to your dashboard.")}</p>{children}<small className="disclaimer">ResQ is an academic prototype, not a replacement for official emergency services.</small></div><small className="copyright">© {new Date().getFullYear()} ResQ Emergency Response System</small></main></div>;
}

function AuthPage({ mode, onAuthenticated }) {
  const isRegister = mode === "register";
  const navigate = useNavigate();
  const [values, setValues] = useState({ fullName: "", email: "", password: "", confirm: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  function update(key, value) { setValues(old => ({ ...old, [key]: value })); }

  async function submit(event) {
    event.preventDefault(); setError(""); setMessage("");
    if (isRegister && values.password !== values.confirm) { setError("Your passwords do not match."); return; }
    setLoading(true);
    try {
      const endpoint = isRegister ? "/auth/register" : "/auth/login";
      const body = isRegister
        ? { fullName: values.fullName.trim(), email: values.email.trim(), password: values.password }
        : { email: values.email.trim(), password: values.password, rememberMe };
      const data = await apiRequest(endpoint, { method: "POST", body: JSON.stringify(body) });
      if (isRegister) {
        setMessage(data.message || "Your account has been created. You can now sign in.");
        setTimeout(() => navigate("/login"), 900);
      } else {
        saveSession(data.token, data.user, rememberMe);
        onAuthenticated(data.user);
        navigate("/dashboard", { replace: true });
      }
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  return <AuthLayout mode={mode}>
    <button type="button" className="google-btn" onClick={() => setMessage("Google sign-in is a visual placeholder. Google authentication is not connected yet.")}><b className="google-g">G</b> Continue with Google</button>
    <div className="or-divider"><span />OR CONTINUE WITH EMAIL<span /></div>
    <form className="auth-form" onSubmit={submit}>
      {isRegister && <label>Full name<input value={values.fullName} onChange={e => update("fullName", e.target.value)} placeholder="Enter your full name" autoComplete="name" required /></label>}
      <label>Email address<input type="email" value={values.email} onChange={e => update("email", e.target.value)} placeholder="you@example.com" autoComplete="email" required /></label>
      <label>Password<div className="password-wrap"><input type={showPassword ? "text" : "password"} value={values.password} onChange={e => update("password", e.target.value)} placeholder="Enter your password" minLength={8} autoComplete={isRegister ? "new-password" : "current-password"} required /><button type="button" className="eye-btn" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
      {isRegister ? <label>Confirm password<div className="password-wrap"><input type={showConfirm ? "text" : "password"} value={values.confirm} onChange={e => update("confirm", e.target.value)} placeholder="Re-enter your password" minLength={8} autoComplete="new-password" required /><button type="button" className="eye-btn" onClick={() => setShowConfirm(v => !v)} aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}>{showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label> : <div className="remember-row"><label className="remember-label"><input type="checkbox" checked={rememberMe} onChange={e => setRememberMe(e.target.checked)} /> Remember me</label><small>Secure access</small></div>}
      {error && <div className="form-error" role="alert">{error}</div>}{message && <div className="form-message" role="status">{message}</div>}
      <button className="btn red submit-btn" disabled={loading}>{loading ? "Please wait..." : isRegister ? "Create account" : "Sign in"}<ArrowRight size={16} /></button>
    </form>
    <div className="auth-switch">{isRegister ? "Already have an account?" : "Don't have an account?"} <Link to={isRegister ? "/login" : "/register"}>{isRegister ? "Sign in" : "Create account"}</Link></div>
  </AuthLayout>;
}

function ActivateResponderPage() {
  const location = useLocation();
  const token = new URLSearchParams((location.hash || "").replace(/^#/, "")).get("token") || "";
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event) {
    event.preventDefault(); setError(""); setMessage("");
    if (!token) { setError("The invitation link is missing its token. Ask your administrator for a new invitation."); return; }
    if (password !== confirm) { setError("Your passwords do not match."); return; }
    setLoading(true);
    try {
      const result = await apiRequest("/auth/activate-responder", { method: "POST", body: JSON.stringify({ token, password }) });
      setMessage(result.message || "Account activated. You can now sign in.");
      setTimeout(() => navigate("/login", { replace: true }), 1400);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }

  return <AuthLayout mode="login" eyebrow="RESPONDER INVITATION" title="Set your password" description="Create a password to activate your ResQ responder account.">
    <form className="auth-form" onSubmit={submit}>
      <label>New password<div className="password-wrap"><input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} minLength={8} autoComplete="new-password" placeholder="At least 8 characters" required /><button type="button" className="eye-btn" onClick={() => setShowPassword(value => !value)} aria-label="Toggle password visibility">{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>
      <label>Confirm password<input type="password" value={confirm} onChange={e => setConfirm(e.target.value)} minLength={8} autoComplete="new-password" placeholder="Enter your password again" required /></label>
      {error && <div className="form-error" role="alert">{error}</div>}{message && <div className="form-message" role="status">{message}</div>}
      <button className="btn red submit-btn" disabled={loading}>{loading ? "Activating…" : "Activate responder account"}<ArrowRight size={16} /></button>
    </form>
    <div className="auth-switch"><Link to="/login">Return to sign in</Link></div>
  </AuthLayout>;
}

function RoleDashboard({ user, onLogout }) {
  if (user.role === "admin") return <AdminDashboard user={user} onLogout={onLogout} />;
  if (user.role === "responder") return <ResponderDashboard user={user} onLogout={onLogout} />;
  return <CitizenDashboard user={user} onLogout={onLogout} />;
}

export default function App() {
  const [user, setUser] = useState(getStoredUser);
  const [token, setToken] = useState(getStoredToken);
  function logout() { clearSession(); setUser(null); setToken(null); }
  function authenticated(nextUser) { setUser(nextUser); setToken(getStoredToken()); }
  return <Routes>
    <Route path="/" element={user && token ? <Navigate to="/dashboard" replace /> : <Landing />} />
    <Route path="/login" element={user && token ? <Navigate to="/dashboard" replace /> : <AuthPage mode="login" onAuthenticated={authenticated} />} />
    <Route path="/register" element={user && token ? <Navigate to="/dashboard" replace /> : <AuthPage mode="register" onAuthenticated={authenticated} />} />
    <Route path="/activate" element={<ActivateResponderPage />} />
    <Route path="/dashboard" element={user && token ? <RoleDashboard user={user} onLogout={logout} /> : <Navigate to="/login" replace />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}
