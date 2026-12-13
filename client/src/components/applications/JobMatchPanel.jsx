import { useCallback, useEffect, useState } from "react";
import Alert from "../common/Alert.jsx";
import Button from "../common/Button.jsx";
import Card from "../common/Card.jsx";
import { analyzeJobMatch, listJobMatchAnalyses } from "../../services/aiService.js";

const RESUME_MAX = 15000;
const JOB_MAX = 10000;

const SECTIONS = [
  ["matchingSkills", "Matching skills"],
  ["missingSkills", "Missing skills"],
  ["missingKeywords", "Missing keywords"],
  ["relevantExperience", "Relevant experience"],
  ["recommendations", "Recommendations"],
  ["resumeSuggestions", "Resume suggestions"],
];

function friendlyError(error) {
  if (error.status === 429) return "You have made too many AI requests. Please wait a few minutes and try again.";
  if (error.status === 503) return "AI analysis is not available right now because it is not configured on the server.";
  if (error.status === 504 || error.isTimeout) return "The AI service took too long to respond. Please try again.";
  if (error.status === 502) return "The AI service returned an unusable answer. Please try again.";
  return error.message || "The analysis could not be completed.";
}

function Results({ result }) {
  return (
    <div className="job-match__results">
      <p className="job-match__score" aria-label={`Estimated match score ${result.score} out of 100`}>
        <strong>{result.score}</strong><span>/ 100 estimated match</span>
      </p>
      {SECTIONS.map(([key, title]) => (
        <section key={key}>
          <h4>{title}</h4>
          {result[key]?.length ? (
            <ul>{result[key].map((item, index) => <li key={`${key}-${index}`}>{item}</li>)}</ul>
          ) : <p className="job-match__none">Nothing listed.</p>}
        </section>
      ))}
    </div>
  );
}

export default function JobMatchPanel({ applicationId, defaultJobDescription = "" }) {
  const [resumeText, setResumeText] = useState("");
  const [jobDescription, setJobDescription] = useState(defaultJobDescription);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [current, setCurrent] = useState(null);
  const [history, setHistory] = useState([]);
  const [historyError, setHistoryError] = useState("");

  const loadHistory = useCallback(async () => {
    try {
      setHistory(await listJobMatchAnalyses(applicationId));
      setHistoryError("");
    } catch {
      setHistoryError("Previous analyses could not be loaded.");
    }
  }, [applicationId]);

  useEffect(() => {
    queueMicrotask(() => { void loadHistory(); });
  }, [loadHistory]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (!resumeText.trim()) {
      setError("Paste your resume text first.");
      return;
    }
    if (!jobDescription.trim()) {
      setError("Add a job description to compare against.");
      return;
    }
    setLoading(true);
    try {
      const data = await analyzeJobMatch({ resumeText, jobDescription, applicationId });
      setCurrent(data.result);
      await loadHistory();
    } catch (requestError) {
      setError(friendlyError(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className="job-match" as="section" aria-labelledby="job-match-heading">
      <h3 id="job-match-heading">Analyze match</h3>
      <Alert variant="info">
        Results are AI-generated estimates and suggestions, not a guarantee of selection or employment.
        Only the text you paste is used. Email addresses and phone numbers are removed before it is sent.
      </Alert>
      <form className="job-match__form" onSubmit={handleSubmit}>
        <label className="field__label" htmlFor="job-match-resume">Resume text</label>
        <textarea
          id="job-match-resume"
          className="field__control"
          rows={8}
          maxLength={RESUME_MAX}
          value={resumeText}
          onChange={(event) => setResumeText(event.target.value)}
          placeholder="Paste your resume as plain text"
        />
        <label className="field__label" htmlFor="job-match-job">Job description</label>
        <textarea
          id="job-match-job"
          className="field__control"
          rows={6}
          maxLength={JOB_MAX}
          value={jobDescription}
          onChange={(event) => setJobDescription(event.target.value)}
          placeholder="Paste the job description"
        />
        <Button type="submit" loading={loading} loadingLabel="Analyzing…">Analyze match</Button>
      </form>
      {error && <Alert variant="error">{error}</Alert>}
      {loading && <p role="status">Analyzing — this can take up to a minute.</p>}
      {!loading && !current && !error && (
        <p className="job-match__none">No analysis yet. Paste your resume and run an analysis.</p>
      )}
      {current && <Results result={current} />}
      <section className="job-match__history">
        <h4>Previous analyses</h4>
        {historyError && <Alert variant="error">{historyError}</Alert>}
        {!historyError && history.length === 0 && <p className="job-match__none">No saved analyses for this application.</p>}
        {history.length > 0 && (
          <ul>
            {history.map((item) => (
              <li key={item.id}>
                <button type="button" className="job-match__history-item" onClick={() => setCurrent(item.result)}>
                  Score {item.result.score}/100 — {new Date(item.createdAt).toLocaleString()}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Card>
  );
}
