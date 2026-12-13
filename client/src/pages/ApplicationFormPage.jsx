import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Alert from "../components/common/Alert.jsx";
import Card from "../components/common/Card.jsx";
import Loader from "../components/common/Loader.jsx";
import ApplicationForm from "../components/applications/ApplicationForm.jsx";
import DashboardLayout from "../components/layout/DashboardLayout.jsx";
import useAuth from "../hooks/useAuth.js";
import { createApplication, getApplication, updateApplication } from "../services/applicationService.js";

export default function ApplicationFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, logout, isLoggingOut } = useAuth();
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    if (!id) return;
    getApplication(id)
      .then(setApplication)
      .catch((error) => setLoadError(error.message || "Application could not be loaded."))
      .finally(() => setLoading(false));
  }, [id]);

  async function submit(data) {
    const saved = id ? await updateApplication(id, data) : await createApplication(data);
    navigate(`/applications/${saved._id}`, {
      replace: true,
      state: {
        successMessage: id
          ? "Application updated successfully."
          : "Application created successfully.",
      },
    });
  }

  return (
    <DashboardLayout user={user} onLogout={logout} isLoggingOut={isLoggingOut}>
      <section className="page-heading">
        <div>
          <p className="eyebrow">Application details</p>
          <h2>{id ? "Edit application" : "Add application"}</h2>
        </div>
        <Link className="button button--secondary" to="/applications">Back to applications</Link>
      </section>
      {loading && <Loader label="Loading application" />}
      {loadError && <Alert variant="error">{loadError}</Alert>}
      {!loading && !loadError && (
        <Card className="application-form-card">
          <ApplicationForm
            application={application}
            onSubmit={submit}
            onCancel={() => navigate(id ? `/applications/${id}` : "/applications")}
          />
        </Card>
      )}
    </DashboardLayout>
  );
}
