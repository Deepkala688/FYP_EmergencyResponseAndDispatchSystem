import DashboardLayout, { EmptyState, PageHeading } from "./DashboardLayout.jsx";
export default function ResponderDashboard({ user, onLogout }) {
  return <DashboardLayout user={user} onLogout={onLogout} workspace="Responder"><PageHeading eyebrow="RESPONDER WORKSPACE" title={`Welcome, ${(user.name || "Responder").split(" ")[0]}.`} description="The responder dashboard will be completed in the next dashboard increment." /><section className="dash-panel"><EmptyState title="Responder dashboard in progress" text="Dispatch assignments, availability and response updates will be added in the responder dashboard feature." /></section></DashboardLayout>;
}
