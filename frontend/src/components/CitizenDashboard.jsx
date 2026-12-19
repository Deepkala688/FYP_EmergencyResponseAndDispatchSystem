import DashboardLayout, { EmptyState, PageHeading } from "./DashboardLayout.jsx";
export default function CitizenDashboard({ user, onLogout }) {
  return <DashboardLayout user={user} onLogout={onLogout} workspace="Citizen"><PageHeading eyebrow="CITIZEN WORKSPACE" title={`Welcome, ${(user.name || "Citizen").split(" ")[0]}.`} description="Your citizen dashboard will be completed in the next dashboard increment." /><section className="dash-panel"><EmptyState title="Citizen dashboard in progress" text="Emergency reporting and personal report history will be added in the citizen dashboard feature." /></section></DashboardLayout>;
}
