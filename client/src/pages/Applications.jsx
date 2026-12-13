import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Alert from "../components/common/Alert.jsx";
import Button from "../components/common/Button.jsx";
import Card from "../components/common/Card.jsx";
import EmptyState from "../components/common/EmptyState.jsx";
import Loader from "../components/common/Loader.jsx";
import ConfirmDialog from "../components/applications/ConfirmDialog.jsx";
import StatusBadge from "../components/applications/StatusBadge.jsx";
import useDebouncedValue from "../hooks/useDebouncedValue.js";
import useAuth from "../hooks/useAuth.js";
import DashboardLayout from "../components/layout/DashboardLayout.jsx";
import { deleteApplication, listApplications, updateApplication } from "../services/applicationService.js";

const statuses = ["Wishlist", "Applied", "Assessment", "Interview", "Selected", "Rejected", "Withdrawn"];
const allowedParams = ["q", "status", "from", "to", "sort", "order", "page", "limit"];

function queryObject(searchParams) {
  return Object.fromEntries([...searchParams.entries()].filter(([key]) => allowedParams.includes(key)));
}

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString() : "—";
}

export default function Applications() {
  const { user, logout, isLoggingOut } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const query = queryObject(searchParams);
  const [searchText, setSearchText] = useState(query.q ?? "");
  const debouncedSearch = useDebouncedValue(searchText);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(null);
  const [rowError, setRowError] = useState("");
  const deleteTriggerRef = useRef(null);
  const headingRef = useRef(null);

  const updateQuery = useCallback((updates, replace = false) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      for (const [key, value] of Object.entries(updates)) {
        if (value === "" || value === undefined || value === null) next.delete(key);
        else next.set(key, String(value));
      }
      return next;
    }, { replace });
  }, [setSearchParams]);

  useEffect(() => {
    queueMicrotask(() => setSearchText(query.q ?? ""));
  }, [query.q]);

  useEffect(() => {
    if (debouncedSearch !== (query.q ?? "")) {
      updateQuery({ q: debouncedSearch, page: undefined }, true);
    }
  }, [debouncedSearch, query.q, updateQuery]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await listApplications(queryObject(searchParams));
      const { page, total, totalPages } = data.pagination;
      if (data.data.length === 0 && total > 0 && page > totalPages) {
        // Requested page is past the end (stale URL or last row deleted): go to the last page.
        updateQuery({ page: totalPages > 1 ? totalPages : undefined }, true);
        return;
      }
      setResult(data);
    } catch (requestError) {
      setError(requestError.message || "Applications could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [searchParams, updateQuery]);

  useEffect(() => {
    queueMicrotask(() => { void load(); });
  }, [load]);

  async function changeStatus(application, status) {
    const previous = result;
    setResult((current) => ({
      ...current,
      data: current.data.map((item) => item._id === application._id ? { ...item, status } : item),
    }));
    setRowError("");
    try {
      await updateApplication(application._id, { status });
    } catch (requestError) {
      setResult(previous);
      setRowError(requestError.message || "Status could not be updated.");
    }
  }

  async function confirmDelete() {
    if (!confirming) return;
    try {
      await deleteApplication(confirming._id);
      setConfirming(null);
      await load();
      // The deleted row's trigger no longer exists, so keep keyboard focus on the page.
      requestAnimationFrame(() => headingRef.current?.focus());
    } catch (requestError) {
      setRowError(requestError.message || "Application could not be deleted.");
      setConfirming(null);
      requestAnimationFrame(() => deleteTriggerRef.current?.focus());
    }
  }

  return (
    <DashboardLayout user={user} onLogout={logout} isLoggingOut={isLoggingOut}>
      <section className="page-heading">
        <div>
          <p className="eyebrow">Your career search</p>
          <h2 ref={headingRef} tabIndex={-1}>Applications</h2>
        </div>
        <Link className="button button--primary" to="/applications/new">Add application</Link>
      </section>

      <Card className="application-filters">
        <label className="field">
          <span className="field__label">Search company or role</span>
          <input value={searchText} onChange={(event) => setSearchText(event.target.value)} type="search" maxLength={200} />
        </label>
        <label className="field">
          <span className="field__label">Status</span>
          <select value={query.status ?? ""} onChange={(event) => updateQuery({ status: event.target.value, page: undefined })}>
            <option value="">All statuses</option>
            {statuses.map((status) => <option key={status}>{status}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field__label">Applied from</span>
          <input type="date" value={query.from ?? ""} onChange={(event) => updateQuery({ from: event.target.value, page: undefined })} />
        </label>
        <label className="field">
          <span className="field__label">Applied to</span>
          <input type="date" value={query.to ?? ""} onChange={(event) => updateQuery({ to: event.target.value, page: undefined })} />
        </label>
        <label className="field">
          <span className="field__label">Sort by</span>
          <select value={query.sort ?? "appliedDate"} onChange={(event) => updateQuery({ sort: event.target.value })}>
            <option value="appliedDate">Applied date</option>
            <option value="createdAt">Date added</option>
            <option value="companyName">Company</option>
            <option value="deadline">Deadline</option>
          </select>
        </label>
        <label className="field">
          <span className="field__label">Order</span>
          <select value={query.order ?? "desc"} onChange={(event) => updateQuery({ order: event.target.value })}>
            <option value="desc">Newest first</option>
            <option value="asc">Oldest first</option>
          </select>
        </label>
      </Card>

      {rowError && <Alert variant="error">{rowError}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}
      {loading && <Loader label="Loading applications" />}

      {!loading && !error && result?.data?.length === 0 && result.pagination.total === 0 && (
        query.q || query.status || query.from || query.to
          ? <EmptyState title="No results for these filters">Try changing or clearing the search filters.</EmptyState>
          : <EmptyState title="No applications yet">Start tracking your search by adding your first application.</EmptyState>
      )}

      {!loading && result?.data?.length > 0 && (
        <>
          <section className="application-list" aria-label="Your applications">
            {result.data.map((application) => (
              <Card className="application-row" key={application._id}>
                <div className="application-row__main">
                  <Link className="application-row__title" to={`/applications/${application._id}`}>{application.jobRole}</Link>
                  <span>{application.companyName}</span>
                  <span className="application-row__meta">{application.location || "Location not set"} · Applied {formatDate(application.appliedDate)}</span>
                </div>
                <StatusBadge status={application.status} />
                <label className="application-row__status">
                  <span className="sr-only">Update status for {application.companyName}</span>
                  <select value={application.status} onChange={(event) => void changeStatus(application, event.target.value)}>
                    {statuses.map((status) => <option key={status}>{status}</option>)}
                  </select>
                </label>
                <div className="application-row__actions">
                  <Link className="button button--secondary" to={`/applications/${application._id}/edit`}>Edit</Link>
                  <Button variant="ghost" className="button--danger" onClick={(event) => {
                    deleteTriggerRef.current = event.currentTarget;
                    setConfirming(application);
                  }}>Delete</Button>
                </div>
              </Card>
            ))}
          </section>
          <nav className="pagination" aria-label="Application pages">
            <Button variant="secondary" disabled={result.pagination.page <= 1} onClick={() => updateQuery({ page: result.pagination.page - 1 })}>Previous</Button>
            <span>Page {result.pagination.page} of {Math.max(result.pagination.totalPages, 1)} · {result.pagination.total} total</span>
            <Button variant="secondary" disabled={result.pagination.page >= result.pagination.totalPages} onClick={() => updateQuery({ page: result.pagination.page + 1 })}>Next</Button>
          </nav>
        </>
      )}

      {confirming && (
        <ConfirmDialog
          title="Delete application?"
          message={`This will permanently remove ${confirming.companyName} — ${confirming.jobRole}.`}
          confirmLabel={`Delete ${confirming.companyName} application`}
          onConfirm={() => void confirmDelete()}
          onCancel={() => {
            setConfirming(null);
            requestAnimationFrame(() => deleteTriggerRef.current?.focus());
          }}
        />
      )}
    </DashboardLayout>
  );
}
