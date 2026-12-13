import { useId, useState } from "react";
import Alert from "../components/common/Alert.jsx";
import Button from "../components/common/Button.jsx";
import Card from "../components/common/Card.jsx";
import InputField from "../components/common/InputField.jsx";
import DashboardLayout from "../components/layout/DashboardLayout.jsx";
import useAuth from "../hooks/useAuth.js";
import { evaluateCommunication, generateCommunicationQuiz } from "../services/aiService.js";

const LEVELS = ["Fresher", "Junior", "Mid"];
const RESPONSE_MAX = 2000;

function ScenarioCard({ item, jobRole }) {
  const uid = useId();
  const [response, setResponse] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (!response.trim()) {
      setError("Write your response first.");
      return;
    }
    setLoading(true);
    try {
      setFeedback(await evaluateCommunication({ prompt: item.prompt, response, jobRole }));
    } catch (requestError) {
      setError(requestError.message || "Feedback could not be generated.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <li className="ip-question">
      <p className="eyebrow">{item.kind}</p>
      <h4 className="ip-question__text">{item.prompt}</h4>
      {item.tips && <p className="jm-hint">Tip: {item.tips}</p>}
      <form className="ip-practice" onSubmit={handleSubmit}>
        <label className="jm-label" htmlFor={`${uid}-r`}>Your response</label>
        <textarea
          id={`${uid}-r`}
          className="jm-textarea ip-practice__input"
          rows={5}
          maxLength={RESPONSE_MAX}
          value={response}
          disabled={loading}
          aria-describedby={`${uid}-c`}
          onChange={(event) => setResponse(event.target.value)}
        />
        <p id={`${uid}-c`} className="jm-hint">{response.length}/{RESPONSE_MAX} characters</p>
        <div className="jm-actions">
          <Button type="submit" variant="secondary" loading={loading} loadingLabel="Getting feedback…">
            Get feedback
          </Button>
        </div>
        {error && <Alert variant="error">{error}</Alert>}
      </form>
      {feedback && (
        <div className="ip-feedback" role="region" aria-label="Feedback on your response">
          <p className="ip-feedback__score">Score: {feedback.score}/10</p>
          <p><strong>Clarity:</strong> {feedback.clarity}</p>
          <p><strong>Tone:</strong> {feedback.tone}</p>
          <p><strong>Grammar:</strong> {feedback.grammar}</p>
          <div className="ip-feedback__lists">
            <section>
              <h5>Strengths</h5>
              <ul>{feedback.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
            </section>
            <section>
              <h5>Improvements</h5>
              <ul>{feedback.improvements.map((s, i) => <li key={i}>{s}</li>)}</ul>
            </section>
          </div>
          <section>
            <h5>Improved version</h5>
            <p className="ip-answer">{feedback.improvedVersion}</p>
          </section>
        </div>
      )}
    </li>
  );
}

export default function CommunicationTest() {
  const { user, logout, isLoggingOut } = useAuth();
  const [jobRole, setJobRole] = useState("");
  const [level, setLevel] = useState("Fresher");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [roleError, setRoleError] = useState("");
  const [quiz, setQuiz] = useState(null);
  const [activeRole, setActiveRole] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (jobRole.trim().length < 2) {
      setRoleError("Enter a job role (at least 2 characters).");
      return;
    }
    setRoleError("");
    setLoading(true);
    try {
      const role = jobRole.trim();
      setQuiz(await generateCommunicationQuiz({ jobRole: role, experienceLevel: level }));
      setActiveRole(role);
    } catch (requestError) {
      setError(requestError.message || "The test could not be generated.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <DashboardLayout user={user} onLogout={logout} isLoggingOut={isLoggingOut}>
      <section className="page-heading">
        <div>
          <p className="eyebrow">Workplace communication</p>
          <h2>Communication test</h2>
        </div>
      </section>
      <Card className="ip-card">
        <Alert variant="info">
          Four short workplace scenarios, each scored for clarity, tone and grammar. Feedback is AI-generated and can be
          wrong. Do not enter real personal data while testing on the free tier.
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
              error={roleError}
              onChange={(event) => setJobRole(event.target.value)}
              placeholder="e.g. Support Engineer"
            />
            <div className="field">
              <label className="field__label" htmlFor="ct-level">Experience level</label>
              <select
                id="ct-level"
                className="ip-select"
                value={level}
                disabled={loading}
                onChange={(event) => setLevel(event.target.value)}
              >
                {LEVELS.map((item) => <option key={item}>{item}</option>)}
              </select>
            </div>
          </div>
          <div className="jm-actions">
            <Button type="submit" loading={loading} loadingLabel="Generating…">Start communication test</Button>
            {loading && <p role="status" className="jm-hint">This can take up to a minute on the free tier.</p>}
          </div>
        </form>
        {error && <Alert variant="error">{error}</Alert>}
      </Card>
      {!quiz && !loading && !error && <p className="jm-empty">No test yet. Enter a role and start the test.</p>}
      {quiz && (
        <Card as="section" className="ip-group" aria-labelledby="ct-heading">
          <h3 id="ct-heading">Scenarios</h3>
          <ol className="ip-list">
            {quiz.prompts.map((item, index) => (
              <ScenarioCard key={`${index}-${item.prompt}`} item={item} jobRole={activeRole} />
            ))}
          </ol>
        </Card>
      )}
    </DashboardLayout>
  );
}
