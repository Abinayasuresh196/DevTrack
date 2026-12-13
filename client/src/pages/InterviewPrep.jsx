import { useEffect, useState } from "react";
import Alert from "../components/common/Alert.jsx";
import Button from "../components/common/Button.jsx";
import Card from "../components/common/Card.jsx";
import InputField from "../components/common/InputField.jsx";
import InterviewQuestion from "../components/interview/InterviewQuestion.jsx";
import DashboardLayout from "../components/layout/DashboardLayout.jsx";
import useAuth from "../hooks/useAuth.js";
import { generateInterviewQuestions } from "../services/aiService.js";
import { getApplication, listApplications } from "../services/applicationService.js";
import { MAX_SKILLS, parseSkills, validateSkills } from "../utils/skills.js";

const LEVELS = ["Fresher", "Junior", "Mid"];
const JOB_MAX = 6000;
const GROUPS = [
  ["technical", "Technical"],
  ["hr", "HR"],
  ["scenario", "Scenario"],
];

function skillsHint(skills) {
  if (skills.length === 0) return 'Separate skills with commas, "and", "or", "with", "&" or new lines (up to ' + MAX_SKILLS + ").";
  return `Detected ${skills.length} of ${MAX_SKILLS} skills: ${skills.join(" \u00b7 ")}`;
}

export default function InterviewPrep() {
  const { user, logout, isLoggingOut } = useAuth();
  const [jobRole, setJobRole] = useState("");
  const [skillsText, setSkillsText] = useState("");
  const [level, setLevel] = useState("Fresher");
  const [jobDescription, setJobDescription] = useState("");
  const [applicationId, setApplicationId] = useState("");
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [questions, setQuestions] = useState(null);
  const [practiceRole, setPracticeRole] = useState("");

  useEffect(() => {
    let active = true;
    listApplications({ limit: 50 })
      .then((data) => { if (active) setApplications(data.data ?? []); })
      .catch(() => {}); // the select is optional; the form works without it
    return () => { active = false; };
  }, []);

  async function handleApplicationChange(event) {
    const id = event.target.value;
    setApplicationId(id);
    if (!id) return;
    try {
      const application = await getApplication(id);
      setJobRole(application.jobRole ?? "");
      setJobDescription((application.jobDescription ?? "").slice(0, JOB_MAX));
    } catch {
      setError("That application could not be loaded.");
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    const skills = parseSkills(skillsText);
    const problems = {};
    if (jobRole.trim().length < 2) problems.jobRole = "Enter a job role (at least 2 characters).";
    if (jobRole.trim().length > 100) problems.jobRole = "Job role must be 100 characters or fewer.";
    const skillsProblem = validateSkills(skills);
    if (skillsProblem) problems.skills = skillsProblem;
    setFieldErrors(problems);
    if (Object.keys(problems).length) return;

    setLoading(true);
    try {
      const role = jobRole.trim();
      const data = await generateInterviewQuestions({
        jobRole: role,
        skills,
        experienceLevel: level,
        jobDescription: jobDescription.trim(),
        applicationId,
      });
      setQuestions(data);
      setPracticeRole(role);
    } catch (requestError) {
      setError(requestError.message || "Questions could not be generated.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <DashboardLayout user={user} onLogout={logout} isLoggingOut={isLoggingOut}>
      <section className="page-heading">
        <div>
          <p className="eyebrow">AI interview preparation</p>
          <h2>Interview prep</h2>
        </div>
      </section>

      <Card className="ip-card">
        <Alert variant="info">
          Questions and feedback are AI-generated and can be wrong, so use them as practice, not as fact.
          Do not enter real personal data while testing on the free tier.
        </Alert>
        <form className="ip-form" onSubmit={handleSubmit} noValidate>
          <div className="ip-form__grid">
            <InputField
              label="Job role"
              name="jobRole"
              value={jobRole}
              maxLength={100}
              required
              disabled={loading}
              error={fieldErrors.jobRole}
              onChange={(event) => setJobRole(event.target.value)}
              placeholder="e.g. Backend Developer"
            />
            <div className="field">
              <label className="field__label" htmlFor="ip-level">Experience level</label>
              <select
                id="ip-level"
                className="ip-select"
                value={level}
                disabled={loading}
                onChange={(event) => setLevel(event.target.value)}
              >
                {LEVELS.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>
          </div>
          <InputField
            label="Skills"
            name="skills"
            value={skillsText}
            disabled={loading}
            error={fieldErrors.skills}
            hint={skillsHint(parseSkills(skillsText))}
            onChange={(event) => setSkillsText(event.target.value)}
            placeholder="e.g. Node.js, MongoDB, REST APIs"
          />
          <div className="field">
            <label className="field__label" htmlFor="ip-application">Use details from an application (optional)</label>
            <select
              id="ip-application"
              className="ip-select"
              value={applicationId}
              disabled={loading}
              onChange={handleApplicationChange}
            >
              <option value="">None</option>
              {applications.map((application) => (
                <option key={application._id ?? application.id} value={application._id ?? application.id}>
                  {application.companyName} — {application.jobRole}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field__label" htmlFor="ip-job">Job description (optional)</label>
            <textarea
              id="ip-job"
              className="jm-textarea"
              rows={6}
              maxLength={JOB_MAX}
              value={jobDescription}
              disabled={loading}
              aria-describedby="ip-job-count"
              onChange={(event) => setJobDescription(event.target.value)}
              placeholder="Paste the job description for more relevant questions"
            />
            <p id="ip-job-count" className="jm-hint">{jobDescription.length}/{JOB_MAX} characters</p>
          </div>
          <div className="jm-actions">
            <Button type="submit" loading={loading} loadingLabel="Generating…">Generate questions</Button>
            {loading && (
              <p role="status" className="jm-hint">Generating questions. This can take up to a minute on the free tier.</p>
            )}
          </div>
        </form>
        {error && <Alert variant="error">{error}</Alert>}
      </Card>

      {!questions && !loading && !error && (
        <p className="jm-empty">No questions yet. Enter a role and skills, then choose Generate questions.</p>
      )}

      {questions && (
        <div className="ip-results">
          {GROUPS.map(([key, title]) => (
            <Card as="section" className="ip-group" key={key} aria-labelledby={`ip-group-${key}`}>
              <h3 id={`ip-group-${key}`}>{title} questions</h3>
              <ol className="ip-list">
                {(questions[key] ?? []).map((item, index) => (
                  <InterviewQuestion key={`${key}-${index}-${item.question}`} item={item} jobRole={practiceRole} />
                ))}
              </ol>
            </Card>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
