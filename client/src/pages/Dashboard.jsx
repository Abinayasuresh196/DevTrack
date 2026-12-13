import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Alert from "../components/common/Alert.jsx";
import Button from "../components/common/Button.jsx";
import Card from "../components/common/Card.jsx";
import EmptyState from "../components/common/EmptyState.jsx";
import Loader from "../components/common/Loader.jsx";
import StatusBadge from "../components/applications/StatusBadge.jsx";
import DashboardLayout from "../components/layout/DashboardLayout.jsx";
import useAuth from "../hooks/useAuth.js";
import { fetchApplicationStats } from "../services/applicationService.js";

const cardStatuses = ["Applied", "Assessment", "Interview", "Selected", "Rejected"];

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString() : "—";
}

export default function Dashboard() {
  const { user, logout, isLoggingOut } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setStats(await fetchApplicationStats());
    } catch (requestError) {
      setError(requestError.message || "Dashboard statistics could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => { void loadStats(); });
  }, [loadStats]);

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
          Track Applications. Analyze Skills. Accelerate Careers.
        </p>
      </section>

      {error && <Alert variant="error">{error}</Alert>}
      {loading && <Loader label="Loading your dashboard" />}
      {!loading && stats && (
        <>
          <section className="dashboard-stat-cards" aria-label="Application statistics">
            <Card className="dashboard-stat-card dashboard-stat-card--total">
              <span>Total applications</span><strong>{stats.total}</strong>
            </Card>
            {cardStatuses.map((status) => (
              <Card className="dashboard-stat-card" key={status}>
                <span>{status}</span><strong>{stats.cards[status] ?? 0}</strong>
              </Card>
            ))}
          </section>

          {stats.total === 0 && (
            <EmptyState
              title="No applications yet"
              action={<Button as={Link} to="/applications/new">Add your first application</Button>}
            >
              Your dashboard will show application insights once you add your first role.
            </EmptyState>
          )}

          <section className="dashboard-insights">
            <Card className="dashboard-chart-card">
              <h2>Application status</h2>
              <p className="sr-only">Status distribution totals: {Object.entries(stats.byStatus).map(([status, count]) => `${status}: ${count}`).join(", ")}.</p>
              <div className="status-chart" aria-hidden="true">
                {Object.entries(stats.byStatus).map(([status, count]) => (
                  <div className="status-chart__item" key={status}>
                    <span className="status-chart__label">{status}</span>
                    <span className="status-chart__track"><span style={{ width: `${stats.total ? (count / stats.total) * 100 : 0}%` }} /></span>
                    <strong>{count}</strong>
                  </div>
                ))}
              </div>
              <table className="sr-only">
                <caption>Application counts by status</caption>
                <thead><tr><th>Status</th><th>Count</th></tr></thead>
                <tbody>{Object.entries(stats.byStatus).map(([status, count]) => <tr key={status}><th>{status}</th><td>{count}</td></tr>)}</tbody>
              </table>
            </Card>

            <Card className="dashboard-chart-card">
              <h2>Monthly applications</h2>
              <p className="sr-only">Monthly application counts: {stats.monthlyTrend.map(({ month, count }) => `${month}: ${count}`).join(", ")}.</p>
              <div className="trend-chart" aria-hidden="true">
                {stats.monthlyTrend.map(({ month, count }) => {
                  const peak = Math.max(1, ...stats.monthlyTrend.map((item) => item.count));
                  return (
                    <div className="trend-chart__item" key={month}>
                      <strong>{count}</strong>
                      <span className="trend-chart__bar" style={{ height: `${Math.max(4, (count / peak) * 100)}%` }} />
                      <span>{month.slice(5)}</span>
                    </div>
                  );
                })}
              </div>
              <table className="sr-only">
                <caption>Applications by month</caption>
                <thead><tr><th>Month</th><th>Count</th></tr></thead>
                <tbody>{stats.monthlyTrend.map(({ month, count }) => <tr key={month}><th>{month}</th><td>{count}</td></tr>)}</tbody>
              </table>
            </Card>
          </section>

          <section className="dashboard-lists">
            <Card>
              <h2>Upcoming interviews</h2>
              {stats.upcomingInterviews.length ? stats.upcomingInterviews.map((item) => (
                <Link className="dashboard-list-item" key={item._id} to={`/applications/${item._id}`}>
                  <span>{item.jobRole} · {item.companyName}</span><span>{formatDate(item.interviewDate)}</span>
                </Link>
              )) : <p className="dashboard-muted">No upcoming interviews.</p>}
            </Card>
            <Card>
              <h2>Recent activity</h2>
              {stats.recentActivity.length ? stats.recentActivity.map((item) => (
                <Link className="dashboard-list-item" key={item._id} to={`/applications/${item._id}`}>
                  <span>{item.companyName} · {item.jobRole}</span><span><StatusBadge status={item.status} /> {formatDate(item.updatedAt)}</span>
                </Link>
              )) : <p className="dashboard-muted">No recent activity.</p>}
            </Card>
            <Card>
              <h2>Upcoming deadlines</h2>
              {stats.upcomingDeadlines.length ? stats.upcomingDeadlines.map((item) => (
                <Link className="dashboard-list-item" key={item._id} to={`/applications/${item._id}`}>
                  <span>{item.companyName} · {item.jobRole}</span><span>{formatDate(item.deadline)}</span>
                </Link>
              )) : <p className="dashboard-muted">No upcoming deadlines.</p>}
            </Card>
          </section>
          <div className="dashboard-view-all"><Button as={Link} variant="secondary" to="/applications">View applications</Button></div>
        </>
      )}
    </DashboardLayout>
  );
}
