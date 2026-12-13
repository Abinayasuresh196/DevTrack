import EmptyState from "../components/common/EmptyState.jsx";
import DashboardLayout from "../components/layout/DashboardLayout.jsx";
import useAuth from "../hooks/useAuth.js";

export default function Dashboard() {
  const { user, logout, isLoggingOut } = useAuth();

  return (
    <DashboardLayout
      user={user}
      onLogout={logout}
      isLoggingOut={isLoggingOut}
    >
      <section className="dashboard-welcome" aria-labelledby="dashboard-welcome-title">
        <p className="eyebrow">Your workspace</p>
        <h2 id="dashboard-welcome-title">Welcome, {user?.name}.</h2>
        <p>
          DevTrack is a focused space for your internship and job-search journey.
        </p>
      </section>

      <EmptyState
        className="dashboard-empty-state"
        title="Application tracking is coming soon"
      >
        Job application tracking will arrive in the next development phase.
        Applications and progress are not available here yet.
      </EmptyState>
    </DashboardLayout>
  );
}
