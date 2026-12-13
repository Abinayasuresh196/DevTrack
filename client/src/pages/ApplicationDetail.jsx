import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import Alert from "../components/common/Alert.jsx";
import Card from "../components/common/Card.jsx";
import EmptyState from "../components/common/EmptyState.jsx";
import Loader from "../components/common/Loader.jsx";
import JobMatchPanel from "../components/applications/JobMatchPanel.jsx";
import StatusBadge from "../components/applications/StatusBadge.jsx";
import DashboardLayout from "../components/layout/DashboardLayout.jsx";
import useAuth from "../hooks/useAuth.js";
import { getApplication } from "../services/applicationService.js";

function Detail({ label, children }) {
  return <div className="application-detail__item"><dt>{label}</dt><dd>{children || "—"}</dd></div>;
}

export default function ApplicationDetail() {
  const { id } = useParams();
  const location = useLocation();
  const { user, logout, isLoggingOut } = useAuth();
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setApplication(null);
    try {
      setApplication(await getApplication(id));
    } catch (requestError) {
      setError(requestError.message || "Application could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    queueMicrotask(() => { void load(); });
  }, [load]);

  return (
    <DashboardLayout user={user} onLogout={logout} isLoggingOut={isLoggingOut}>
      <section className="page-heading">
        <div><p className="eyebrow">Application details</p><h2>{application?.jobRole ?? "Application"}</h2></div>
        <div className="page-heading__actions">
          <Link className="button button--secondary" to="/applications">All applications</Link>
          {application && <Link className="button button--primary" to={`/applications/${id}/edit`}>Edit</Link>}
        </div>
      </section>
      {location.state?.successMessage && (
        <Alert variant="success">{location.state.successMessage}</Alert>
      )}
      {loading && <Loader label="Loading application" />}
      {error && <Alert variant="error">{error}</Alert>}
      {!loading && !error && !application && <EmptyState title="Application not found"><Link className="button button--primary" to="/applications">Return to applications</Link></EmptyState>}
      {application && (
        <Card className="application-detail">
          <div className="application-detail__heading"><p>{application.companyName}</p><StatusBadge status={application.status} /></div>
          {application.companyWebsite && <a href={application.companyWebsite} target="_blank" rel="noreferrer">Company website</a>}
          <dl className="application-detail__grid">
            <Detail label="Location">{application.location}</Detail>
            <Detail label="Work mode">{application.workMode}</Detail>
            <Detail label="Source">{application.source}</Detail>
            <Detail label="Salary">{application.salary}</Detail>
            <Detail label="Applied">{application.appliedDate && new Date(application.appliedDate).toLocaleDateString()}</Detail>
            <Detail label="Deadline">{application.deadline && new Date(application.deadline).toLocaleDateString()}</Detail>
            <Detail label="Interview">{application.interviewDate && new Date(application.interviewDate).toLocaleDateString()}</Detail>
          </dl>
          <section><h3>Job description</h3><p className="application-detail__text">{application.jobDescription || "No description added."}</p></section>
          <section><h3>Notes</h3><p className="application-detail__text">{application.notes || "No notes added."}</p></section>
        </Card>
      )}
      {application && (
        <JobMatchPanel applicationId={id} defaultJobDescription={application.jobDescription ?? ""} />
      )}
    </DashboardLayout>
  );
}
