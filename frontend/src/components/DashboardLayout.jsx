import { Activity, Bell, FileText, HeartPulse, Home, LogOut, MapPin, ShieldCheck, Siren, Users } from "lucide-react";
import { Link } from "react-router-dom";

function Brand() {
  return <Link className="brand" to="/"><span className="brand-icon"><Siren size={20} /></span><span>ResQ<span className="brand-dot">.</span></span></Link>;
}

export default function DashboardLayout({ user, onLogout, children, workspace, navItems: customNavItems, activeNav, onNavigate, pageTitle = "Overview" }) {
  const isAdmin = user.role === "admin";
  const displayName = user.name || user.full_name || "User";
  const defaultNavItems = isAdmin
    ? [{ label: "Overview", icon: Home, href: "#overview" }, { label: "Emergencies", icon: Siren, href: "#emergencies" }, { label: "Responders", icon: Users, href: "#responders" }, { label: "Hospitals", icon: HeartPulse }, { label: "Reports", icon: FileText }]
    : user.role === "responder"
      ? [{ label: "Overview", icon: Home, href: "#overview" }, { label: "Assignments", icon: Siren, href: "#assignments" }, { label: "Location", icon: MapPin, href: "#location" }]
      : [{ label: "Overview", icon: Home, href: "#overview" }, { label: "My emergencies", icon: Siren }, { label: "My profile", icon: Users }];

  const navItems = customNavItems || defaultNavItems;

  return <div className="dashboard-shell">
    <aside className="sidebar"><Brand /><div className="side-label">{workspace.toUpperCase()} WORKSPACE</div>
      <nav>{navItems.map((item, index) => { const Icon = item.icon; const selected = activeNav ? activeNav === item.key : index === 0; const content = <><Icon size={17} /><span>{item.label}</span>{item.badge && <small>{item.badge}</small>}</>; return onNavigate ? <button type="button" key={item.key || item.label} onClick={() => onNavigate(item.key)} className={`nav-item ${selected ? "selected" : "nav-item-muted"}`}>{content}</button> : item.href ? <a key={item.label} href={item.href} className={`nav-item ${selected ? "selected" : "nav-item-muted"}`}>{content}</a> : <div key={item.label} className={`nav-item ${selected ? "selected" : "nav-item-muted"}`}>{content}</div>; })}</nav>
      <div className="sidebar-bottom"><div className="prototype-note"><ShieldCheck size={15} /> Academic prototype environment</div>
        <div className="profile-mini"><div className="avatar">{displayName.charAt(0).toUpperCase()}</div><div><strong>{displayName}</strong><span>{workspace}</span></div></div>
        <button className="logout-btn" onClick={onLogout}><LogOut size={15} /> Sign out</button>
      </div>
    </aside>
    <main className="dashboard-main"><header className="topbar"><div><span className="breadcrumb">Workspace /</span><strong>{pageTitle}</strong></div><div className="topbar-right"><span className="system-status"><span className="status-dot" /> Local prototype</span><span className="header-bell"><Bell size={17} /></span><div className="avatar">{displayName.charAt(0).toUpperCase()}</div></div></header>
      <div className="content-area" id="overview">{children}<p className="dashboard-disclaimer">ResQ is an academic prototype and is not connected to real emergency services.</p></div>
    </main>
  </div>;
}

export function PageHeading({ eyebrow, title, description, action }) {
  return <div className="page-heading"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}

export function EmptyState({ title, text }) {
  return <div className="empty-state"><FileText size={23} /><strong>{title}</strong><p>{text}</p></div>;
}
