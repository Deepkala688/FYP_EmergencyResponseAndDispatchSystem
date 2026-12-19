import { FileText, MapPin, ShieldCheck, Clock3 } from "lucide-react";
import DashboardLayout, { EmptyState, PageHeading } from "./DashboardLayout.jsx";

export default function CitizenDashboard({ user, onLogout }) {
  const name = (user.name || user.full_name || "there").split(" ")[0];
  return <DashboardLayout user={user} onLogout={onLogout} workspace="Citizen">
    <section className="citizen-welcome"><span className="eyebrow light">CITIZEN WORKSPACE</span><h1>Welcome, {name}.</h1><p>Your personal space for emergency reports and updates.</p></section>
    <PageHeading eyebrow="YOUR ACCOUNT" title="Your overview" description="Access your emergency reporting tools and follow updates linked to your account." />
    <section className="citizen-action-grid"><article className="dash-panel citizen-action"><span className="action-icon"><FileText /></span><h3>Report an emergency</h3><p>The emergency reporting form is the next development feature. It will allow you to submit incident details and confirm your location.</p><span className="feature-status planned">Planned feature</span></article><article className="dash-panel citizen-action"><span className="action-icon"><MapPin /></span><h3>Location assistance</h3><p>Location sharing will help provide incident coordinates for dispatch coordination after the reporting workflow is implemented.</p><span className="feature-status planned">Planned feature</span></article></section>
    <section className="dash-panel citizen-activity"><div className="panel-heading"><div><h3>Your recent activity</h3><p>Emergency reports and status updates associated with your account</p></div></div><EmptyState title="Nothing to show yet" text="When you submit an emergency report, its status and updates will appear here." /></section>
    <div className="safety-notice"><ShieldCheck size={18} /><span><strong>Important safety notice</strong> For real-life emergencies, contact official emergency services in your area. This academic prototype does not dispatch real responders.</span></div>
  </DashboardLayout>;
}
