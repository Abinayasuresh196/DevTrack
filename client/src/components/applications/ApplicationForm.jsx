import { useState } from "react";
import Alert from "../common/Alert.jsx";
import Button from "../common/Button.jsx";
import InputField from "../common/InputField.jsx";

const blankApplication = {
  companyName: "",
  jobRole: "",
  jobDescription: "",
  companyWebsite: "",
  source: "",
  location: "",
  workMode: "On-site",
  salary: "",
  appliedDate: new Date().toISOString().slice(0, 10),
  deadline: "",
  interviewDate: "",
  status: "Wishlist",
  notes: "",
};

const statuses = ["Wishlist", "Applied", "Assessment", "Interview", "Selected", "Rejected", "Withdrawn"];
const optionalText = ["jobDescription", "companyWebsite", "source", "location", "salary", "notes"];

function toInputDate(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}

function getInitialValues(application) {
  if (!application) return blankApplication;
  const values = { ...blankApplication };
  for (const field of Object.keys(blankApplication)) {
    if (application[field] !== undefined && application[field] !== null) {
      values[field] = application[field];
    }
  }
  return {
    ...values,
    appliedDate: toInputDate(application.appliedDate),
    deadline: toInputDate(application.deadline),
    interviewDate: toInputDate(application.interviewDate),
  };
}

export default function ApplicationForm({ application, onSubmit, onCancel }) {
  const [values, setValues] = useState(() => getInitialValues(application));
  const [errors, setErrors] = useState({});
  const [requestError, setRequestError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function change(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: "" }));
  }

  function validate() {
    const next = {};
    if (!values.companyName.trim()) next.companyName = "Company name is required.";
    if (!values.jobRole.trim()) next.jobRole = "Job role is required.";
    if (!values.appliedDate) next.appliedDate = "Applied date is required.";
    if (values.companyWebsite) {
      try {
        const url = new URL(values.companyWebsite);
        if (!["http:", "https:"].includes(url.protocol)) throw new Error("invalid");
      } catch {
        next.companyWebsite = "Enter a valid http or https URL.";
      }
    }
    if (values.deadline && values.appliedDate && values.deadline < values.appliedDate) {
      next.deadline = "Deadline cannot be before the applied date.";
    }
    return next;
  }

  async function submit(event) {
    event.preventDefault();
    const validationErrors = validate();
    setErrors(validationErrors);
    setRequestError("");
    if (Object.keys(validationErrors).length) return;

    const payload = { ...values };
    for (const field of optionalText) {
      if (!payload[field]) delete payload[field];
    }
    for (const field of ["deadline", "interviewDate"]) {
      if (!payload[field]) {
        if (application) payload[field] = null;
        else delete payload[field];
      }
    }

    setSubmitting(true);
    try {
      await onSubmit(payload);
    } catch (error) {
      setRequestError(error.message || "The application could not be saved.");
      setErrors(error.fieldErrors ?? {});
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="application-form" onSubmit={submit} noValidate>
      {requestError && <Alert variant="error">{requestError}</Alert>}
      <div className="application-form__grid">
        <InputField id="application-companyName" name="companyName" label="Company" value={values.companyName} onChange={change} error={errors.companyName} required maxLength={120} />
        <InputField id="application-jobRole" name="jobRole" label="Job role" value={values.jobRole} onChange={change} error={errors.jobRole} required maxLength={120} />
        <InputField id="application-companyWebsite" name="companyWebsite" label="Company website" type="url" value={values.companyWebsite} onChange={change} error={errors.companyWebsite} placeholder="https://example.com" />
        <InputField id="application-source" name="source" label="Source" value={values.source} onChange={change} error={errors.source} maxLength={80} />
        <InputField id="application-location" name="location" label="Location" value={values.location} onChange={change} error={errors.location} maxLength={120} />
        <InputField id="application-salary" name="salary" label="Salary" value={values.salary} onChange={change} error={errors.salary} maxLength={80} />
        <InputField id="application-appliedDate" name="appliedDate" label="Applied date" type="date" value={values.appliedDate} onChange={change} error={errors.appliedDate} required />
        <InputField id="application-deadline" name="deadline" label="Deadline" type="date" value={values.deadline} onChange={change} error={errors.deadline} />
        <InputField id="application-interviewDate" name="interviewDate" label="Interview date" type="date" value={values.interviewDate} onChange={change} error={errors.interviewDate} />
        <label className="field">
          <span className="field__label">Work mode</span>
          <select name="workMode" value={values.workMode} onChange={change}>
            {["Remote", "Hybrid", "On-site"].map((mode) => <option key={mode}>{mode}</option>)}
          </select>
          {errors.workMode && <p className="field__error" role="alert">{errors.workMode}</p>}
        </label>
        <label className="field">
          <span className="field__label">Status</span>
          <select name="status" value={values.status} onChange={change}>
            {statuses.map((status) => <option key={status}>{status}</option>)}
          </select>
          {errors.status && <p className="field__error" role="alert">{errors.status}</p>}
        </label>
        <label className="field application-form__wide">
          <span className="field__label">Job description</span>
          <textarea name="jobDescription" value={values.jobDescription} onChange={change} rows="5" maxLength={10000} />
          {errors.jobDescription && <p className="field__error" role="alert">{errors.jobDescription}</p>}
        </label>
        <label className="field application-form__wide">
          <span className="field__label">Notes</span>
          <textarea name="notes" value={values.notes} onChange={change} rows="4" maxLength={5000} />
          {errors.notes && <p className="field__error" role="alert">{errors.notes}</p>}
        </label>
      </div>
      <div className="application-form__actions">
        <Button type="submit" loading={submitting} loadingLabel="Saving">Save application</Button>
        <Button variant="secondary" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
