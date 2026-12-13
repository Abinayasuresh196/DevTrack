import { useCallback, useEffect, useRef, useState } from "react";
import Alert from "../common/Alert.jsx";
import Button from "../common/Button.jsx";
import Card from "../common/Card.jsx";
import { analyzeJobMatch, listJobMatchAnalyses } from "../../services/aiService.js";

const RESUME_MAX = 6000;
const JOB_MAX = 6000;
const FILE_MAX_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const FILE_ACCEPT = ["application/pdf", ...IMAGE_TYPES].join(",");

function formatSize(bytes) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Resolves with the raw base64 (no "data:...;base64," prefix).
function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(new Error("The file could not be read."));
    reader.readAsDataURL(file);
  });
}

function friendlyError(error) {
  // The server's message is already safe and specific (400/404/429/502/503).
  if (error.isTimeout) return "The request took too long. Please try again.";
  return error.message || "The analysis could not be completed.";
}

function Chips({ items, variant }) {
  if (!items?.length) return <p className="job-match__none">Nothing listed.</p>;
  return (
    <ul className="job-match__chips">
      {items.map((item, index) => (
        <li key={`${variant}-${index}`} className={`job-match__chip job-match__chip--${variant}`}>{item}</li>
      ))}
    </ul>
  );
}

function scoreTone(score) {
  if (score >= 75) return "high";
  if (score >= 50) return "mid";
  return "low";
}

function Results({ result }) {
  const score = result.matchScore;
  return (
    <div className="jm-results">
      <div className="jm-score">
        <div
          className={`jm-score__ring jm-score__ring--${scoreTone(score)}`}
          style={{ "--jm-score": `${score}%` }}
          role="img"
          aria-label={`Estimated match score ${score} out of 100`}
        >
          <span aria-hidden="true"><strong>{score}</strong><small>/ 100</small></span>
        </div>
        <div className="jm-score__body">
          <h4>Estimated match</h4>
          <p>{result.summary || "No summary returned."}</p>
        </div>
      </div>
      <div className="jm-columns">
        <section className="jm-block" aria-labelledby="jm-matched">
          <h4 id="jm-matched">Matched skills</h4>
          <Chips items={result.matchedSkills} variant="matched" />
        </section>
        <section className="jm-block" aria-labelledby="jm-missing">
          <h4 id="jm-missing">Missing skills</h4>
          <Chips items={result.missingSkills} variant="missing" />
        </section>
      </div>
      <section className="jm-block" aria-labelledby="jm-suggestions">
        <h4 id="jm-suggestions">Suggestions</h4>
        {result.suggestions?.length ? (
          <ol className="jm-suggestions">
            {result.suggestions.map((item, index) => <li key={`s-${index}`}>{item}</li>)}
          </ol>
        ) : <p className="job-match__none">Nothing listed.</p>}
      </section>
    </div>
  );
}

export default function JobMatchPanel({ applicationId, defaultJobDescription = "" }) {
  const [resumeText, setResumeText] = useState("");
  const [source, setSource] = useState("text");
  const [pdf, setPdf] = useState(null);
  const [pdfError, setPdfError] = useState("");
  const fileInputRef = useRef(null);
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

  function clearPdf() {
    setPdf(null);
    setPdfError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleFileChange(event) {
    const file = event.target.files?.[0];
    setPdfError("");
    setPdf(null);
    if (!file) return;
    if (file.type !== "application/pdf" && !IMAGE_TYPES.includes(file.type)) {
      setPdfError("Choose a PDF, PNG, JPEG or WebP file.");
      event.target.value = "";
      return;
    }
    if (file.size > FILE_MAX_BYTES) {
      setPdfError(`That file is ${formatSize(file.size)}. The maximum size is 2 MB.`);
      event.target.value = "";
      return;
    }
    try {
      setPdf({ name: file.name, size: file.size, type: file.type, base64: await readFileAsBase64(file) });
    } catch (readError) {
      setPdfError(readError.message);
      event.target.value = "";
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (source === "pdf" && !pdf) {
      setError("Choose a resume PDF or image first.");
      return;
    }
    if (source === "text" && !resumeText.trim()) {
      setError("Paste your resume text first.");
      return;
    }
    if (!jobDescription.trim()) {
      setError("Add a job description to compare against.");
      return;
    }
    setLoading(true);
    try {
      const data = await analyzeJobMatch(
        source === "pdf"
          ? pdf.type === "application/pdf"
            ? { resumePdfBase64: pdf.base64, jobDescription, applicationId }
            : { resumeImageBase64: pdf.base64, resumeImageMimeType: pdf.type, jobDescription, applicationId }
          : { resumeText, jobDescription, applicationId },
      );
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
      <header className="jm-header">
        <h3 id="job-match-heading">AI job match</h3>
        <p>Compare your resume with this job and get an estimated fit, skill gaps and suggestions.</p>
      </header>
      <Alert variant="info">
        Results are AI-generated estimates, not a guarantee of selection or employment. Email addresses and
        phone numbers are removed before sending. Do not paste real personal data while testing on the free tier.
      </Alert>
      <form className="jm-form" onSubmit={handleSubmit}>
        <div className="jm-inputs">
          <div className="jm-field">
            <fieldset className="jm-source" disabled={loading}>
              <legend className="jm-label">Resume source</legend>
              <label className="jm-source__option">
                <input type="radio" name="resume-source" value="text" checked={source === "text"} onChange={() => setSource("text")} />
                <span>Paste text</span>
              </label>
              <label className="jm-source__option">
                <input type="radio" name="resume-source" value="pdf" checked={source === "pdf"} onChange={() => setSource("pdf")} />
                <span>Upload PDF or image</span>
              </label>
            </fieldset>
            {source === "text" ? (
              <>
                <label className="jm-label" htmlFor="job-match-resume">Resume text</label>
                <textarea
                  id="job-match-resume"
                  aria-describedby="job-match-resume-hint"
                  className="jm-textarea"
                  rows={10}
                  maxLength={RESUME_MAX}
                  value={resumeText}
                  onChange={(event) => setResumeText(event.target.value)}
                  placeholder="Paste your resume as plain text"
                />
                <p id="job-match-resume-hint" className="jm-hint">
                  {resumeText.length}/{RESUME_MAX} characters
                </p>
              </>
            ) : (
              <div className="jm-pdf">
                <label className="jm-label" htmlFor="job-match-pdf">Resume file</label>
                <input
                  id="job-match-pdf"
                  ref={fileInputRef}
                  className="jm-file"
                  type="file"
                  accept={FILE_ACCEPT}
                  disabled={loading}
                  aria-describedby="job-match-pdf-hint job-match-pdf-error"
                  onChange={handleFileChange}
                />
                <p id="job-match-pdf-hint" className="jm-hint">
                  PDF, PNG, JPEG or WebP, up to 2 MB. The file is sent to Google&apos;s Gemini API. Do not upload real
                  personal data while testing on the free tier.
                </p>
                <div id="job-match-pdf-error" className="jm-file-error" role="status" aria-live="polite">
                  {pdfError}
                </div>
                {pdf && (
                  <div className="jm-file-chosen">
                    <span className="jm-file-chosen__name">{pdf.name}</span>
                    <span className="jm-hint">{formatSize(pdf.size)}</span>
                    <Button type="button" variant="secondary" disabled={loading} onClick={clearPdf}>Remove</Button>
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="jm-field">
            <label className="jm-label" htmlFor="job-match-job">Job description</label>
            <textarea
              id="job-match-job"
              aria-describedby="job-match-job-hint"
              className="jm-textarea"
              rows={10}
              maxLength={JOB_MAX}
              value={jobDescription}
              onChange={(event) => setJobDescription(event.target.value)}
              placeholder="Paste the job description"
            />
            <p id="job-match-job-hint" className="jm-hint">{jobDescription.length}/{JOB_MAX} characters</p>
          </div>
        </div>
        <div className="jm-actions">
          <Button type="submit" loading={loading} loadingLabel="Analyzing…">Analyze match</Button>
          {loading && <p role="status" className="jm-hint">Analyzing — this can take up to a minute.</p>}
        </div>
      </form>
      {error && <Alert variant="error">{error}</Alert>}
      {!loading && !current && !error && (
        <p className="jm-empty">No analysis yet. Paste your resume and run an analysis.</p>
      )}
      {current && <Results result={current} />}
      <section className="jm-history" aria-labelledby="jm-history-heading">
        <h4 id="jm-history-heading">Previous analyses</h4>
        {historyError && <Alert variant="error">{historyError}</Alert>}
        {!historyError && history.length === 0 && (
          <p className="job-match__none">No saved analyses for this application.</p>
        )}
        {history.length > 0 && (
          <ul>
            {history.map((item) => (
              <li key={item.id}>
                <button type="button" className="job-match__history-item" onClick={() => setCurrent(item.result)}>
                  <span className="jm-history__score">{item.result.matchScore ?? "n/a"}<small>/100</small></span>
                  <span>{new Date(item.createdAt).toLocaleString()}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Card>
  );
}
