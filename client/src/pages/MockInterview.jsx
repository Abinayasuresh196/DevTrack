import { useCallback, useEffect, useRef, useState } from "react";
import Alert from "../components/common/Alert.jsx";
import Button from "../components/common/Button.jsx";
import Card from "../components/common/Card.jsx";
import InputField from "../components/common/InputField.jsx";
import InterviewReport from "../components/interview/InterviewReport.jsx";
import DashboardLayout from "../components/layout/DashboardLayout.jsx";
import useAuth from "../hooks/useAuth.js";
import {
  cancelSpeech,
  speak,
  speechRecognitionSupported,
  speechSynthesisSupported,
  useSpeechRecognition,
} from "../hooks/useSpeech.js";
import { getInterviewReport, nextInterviewTurn } from "../services/aiService.js";
import { MAX_SKILLS, parseSkills, validateSkills } from "../utils/skills.js";

const LEVELS = ["Fresher", "Junior", "Mid"];
const LANGUAGES = [["en-IN", "English (India)"], ["en-US", "English (US)"], ["en-GB", "English (UK)"]];
const ANSWER_MAX = 2000;
const JOB_MAX = 6000;

function skillsHint(skills) {
  if (skills.length === 0) return 'Separate skills with commas, "and", "or", "with", "&" or new lines (up to ' + MAX_SKILLS + ").";
  return `Detected ${skills.length} of ${MAX_SKILLS} skills: ${skills.join(" \u00b7 ")}`;
}

function formatTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export default function MockInterview() {
  const { user, logout, isLoggingOut } = useAuth();
  const [setup, setSetup] = useState({
    jobRole: "",
    skillsText: "",
    level: "Fresher",
    jobDescription: "",
    totalQuestions: 5,
    mode: speechRecognitionSupported ? "voice" : "text",
    lang: "en-IN",
    readAloud: true,
  });
  const [config, setConfig] = useState(null);
  const [phase, setPhase] = useState("setup");
  const [history, setHistory] = useState([]);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [report, setReport] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const logRef = useRef(null);
  const voice = config?.mode === "voice";

  const appendFinal = useCallback((text) => {
    if (text) setAnswer((current) => (current ? `${current} ${text}` : text).slice(0, ANSWER_MAX));
  }, []);
  const speech = useSpeechRecognition({ lang: setup.lang, onFinalText: appendFinal });
  const { stop: stopListening, resetTimer } = speech;

  const interviewerTurns = history.filter((turn) => turn.role === "interviewer").length;
  const waitingForAnswer = phase === "live" && history.at(-1)?.role === "interviewer";
  const questionNumber = Math.min(interviewerTurns, config?.totalQuestions ?? 0);

  // Per-question timer (informational only; nothing is submitted automatically).
  useEffect(() => {
    if (!waitingForAnswer) return undefined;
    const startedAt = Date.now();
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => {
      clearInterval(timer);
      setElapsed(0);
    };
  }, [waitingForAnswer, interviewerTurns]);

  useEffect(() => () => cancelSpeech(), []);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [history]);

  const buildPayload = useCallback((cfg, turns) => ({
    jobRole: cfg.jobRole,
    experienceLevel: cfg.level,
    skills: cfg.skills,
    jobDescription: cfg.jobDescription || undefined,
    totalQuestions: cfg.totalQuestions,
    // The server accepts only role, text and durationSec per turn; local-only fields such as `kind` are dropped.
    history: turns.map(({ role, text, durationSec }) => ({
      role,
      text,
      ...(durationSec !== undefined ? { durationSec } : {}),
    })),
  }), []);

  const advance = useCallback(async (cfg, turns) => {
    setBusy(true);
    setError("");
    try {
      const next = await nextInterviewTurn(buildPayload(cfg, turns));
      if (next.done) {
        setReport(await getInterviewReport(buildPayload(cfg, turns)));
        setPhase("report");
        return;
      }
      setHistory([...turns, { role: "interviewer", text: next.message, kind: next.kind }]);
      setPhase("live");
      resetTimer();
      if (cfg.mode === "voice" && cfg.readAloud) speak(next.message, cfg.lang);
    } catch (requestError) {
      setHistory(turns);
      setPhase("live");
      setError(requestError.message || "The interviewer could not respond.");
    } finally {
      setBusy(false);
    }
  }, [buildPayload, resetTimer]);

  async function handleStart(event) {
    event.preventDefault();
    const skills = parseSkills(setup.skillsText);
    const problems = {};
    if (setup.jobRole.trim().length < 2) problems.jobRole = "Enter a job role (at least 2 characters).";
    const skillsProblem = validateSkills(skills);
    if (skillsProblem) problems.skills = skillsProblem;
    setFieldErrors(problems);
    if (Object.keys(problems).length) return;
    const cfg = {
      jobRole: setup.jobRole.trim(),
      level: setup.level,
      skills,
      jobDescription: setup.jobDescription.trim(),
      totalQuestions: Number(setup.totalQuestions),
      mode: setup.mode,
      lang: setup.lang,
      readAloud: setup.readAloud,
    };
    setConfig(cfg);
    setReport(null);
    setAnswer("");
    setHistory([]);
    setPhase("live");
    await advance(cfg, []);
  }

  async function handleSend(event) {
    event.preventDefault();
    if (busy) return;
    if (!answer.trim()) {
      setError("Say or type your answer first.");
      return;
    }
    stopListening();
    cancelSpeech();
    const seconds = speech.getSpokenSeconds();
    const turn = {
      role: "candidate",
      text: answer.trim(),
      ...(voice && seconds > 0 ? { durationSec: Math.min(seconds, 900) } : {}),
    };
    setAnswer("");
    const turns = [...history, turn];
    setHistory(turns);
    await advance(config, turns);
  }

  async function handleEndEarly() {
    stopListening();
    cancelSpeech();
    const trimmed = history.at(-1)?.role === "interviewer" ? history.slice(0, -1) : history;
    if (trimmed.length < 2) {
      setPhase("setup");
      setHistory([]);
      return;
    }
    setBusy(true);
    setError("");
    try {
      setReport(await getInterviewReport(buildPayload(config, trimmed)));
      setHistory(trimmed);
      setPhase("report");
    } catch (requestError) {
      setError(requestError.message || "The report could not be generated.");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    cancelSpeech();
    stopListening();
    setPhase("setup");
    setHistory([]);
    setReport(null);
    setError("");
    setAnswer("");
  }

  const retryNeeded = phase === "live" && !busy && error && history.at(-1)?.role === "candidate";
  const update = (key) => (event) => setSetup((current) => ({ ...current, [key]: event.target.value }));

  return (
    <DashboardLayout user={user} onLogout={logout} isLoggingOut={isLoggingOut}>
      <section className="page-heading">
        <div>
          <p className="eyebrow">Live mock interview</p>
          <h2>Mock interview</h2>
        </div>
        {phase !== "setup" && (
          <div className="page-heading__actions">
            <Button variant="secondary" onClick={reset} disabled={busy}>New interview</Button>
          </div>
        )}
      </section>

      {phase === "setup" && (
        <Card className="ip-card">
          <Alert variant="info">
            You answer one question at a time and the interviewer may ask follow-ups. At the end you get a report with a
            technical score, a communication score, filler words and pace. AI output can be wrong. Do not enter real
            personal data while testing on the free tier.
          </Alert>
          <form className="ip-form" onSubmit={handleStart} noValidate>
            <div className="ip-form__grid">
              <InputField
                label="Job role"
                name="jobRole"
                value={setup.jobRole}
                maxLength={100}
                required
                error={fieldErrors.jobRole}
                onChange={update("jobRole")}
                placeholder="e.g. Backend Developer"
              />
              <div className="field">
                <label className="field__label" htmlFor="mi-level">Experience level</label>
                <select id="mi-level" className="ip-select" value={setup.level} onChange={update("level")}>
                  {LEVELS.map((item) => <option key={item}>{item}</option>)}
                </select>
              </div>
            </div>
            <InputField
              label="Skills"
              name="skills"
              value={setup.skillsText}
              error={fieldErrors.skills}
              hint={skillsHint(parseSkills(setup.skillsText))}
              onChange={update("skillsText")}
              placeholder="e.g. Node.js, MongoDB, REST APIs"
            />
            <div className="field">
              <label className="field__label" htmlFor="mi-job">Job description (optional)</label>
              <textarea
                id="mi-job"
                className="jm-textarea"
                rows={4}
                maxLength={JOB_MAX}
                value={setup.jobDescription}
                onChange={update("jobDescription")}
              />
            </div>
            <div className="ip-form__grid">
              <div className="field">
                <label className="field__label" htmlFor="mi-count">Number of questions</label>
                <select id="mi-count" className="ip-select" value={setup.totalQuestions} onChange={update("totalQuestions")}>
                  {[3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
              <fieldset className="jm-source">
                <legend className="jm-label">Answer mode</legend>
                <label className="jm-source__option">
                  <input
                    type="radio"
                    name="mi-mode"
                    checked={setup.mode === "voice"}
                    disabled={!speechRecognitionSupported}
                    onChange={() => setSetup((c) => ({ ...c, mode: "voice" }))}
                  />
                  <span>Voice and text</span>
                </label>
                <label className="jm-source__option">
                  <input
                    type="radio"
                    name="mi-mode"
                    checked={setup.mode === "text"}
                    onChange={() => setSetup((c) => ({ ...c, mode: "text" }))}
                  />
                  <span>Text only</span>
                </label>
              </fieldset>
            </div>
            {setup.mode === "voice" && (
              <div className="ip-form__grid">
                <div className="field">
                  <label className="field__label" htmlFor="mi-lang">Speech language</label>
                  <select id="mi-lang" className="ip-select" value={setup.lang} onChange={update("lang")}>
                    {LANGUAGES.map(([code, label]) => <option key={code} value={code}>{label}</option>)}
                  </select>
                </div>
                {speechSynthesisSupported && (
                  <label className="jm-source__option ip-check">
                    <input
                      type="checkbox"
                      checked={setup.readAloud}
                      onChange={(event) => setSetup((c) => ({ ...c, readAloud: event.target.checked }))}
                    />
                    <span>Read the interviewer&apos;s questions aloud</span>
                  </label>
                )}
              </div>
            )}
            {!speechRecognitionSupported && (
              <p className="jm-hint">
                This browser does not support speech recognition, so voice mode is unavailable. Text mode works
                everywhere; Chrome or Edge give the best voice support.
              </p>
            )}
            {setup.mode === "voice" && (
              <p className="jm-hint">
                Voice uses your browser&apos;s speech service (Chrome sends audio to Google). DevTrack does not record or
                store audio, only the text you confirm.
              </p>
            )}
            <div className="jm-actions">
              <Button type="submit" loading={busy} loadingLabel="Starting…">Start interview</Button>
            </div>
          </form>
        </Card>
      )}

      {phase === "live" && config && (
        <Card className="ip-card">
          <div className="mi-progress">
            <p className="mi-progress__label" role="status">
              Question {questionNumber} of {config.totalQuestions}
            </p>
            <progress
              max={config.totalQuestions}
              value={Math.max(questionNumber - (waitingForAnswer ? 1 : 0), 0)}
              aria-label="Interview progress"
            />
            {waitingForAnswer && (
              <p className="jm-hint" aria-hidden="true">Time on this question: {formatTime(elapsed)}</p>
            )}
          </div>
          <ol className="mi-log" role="log" aria-live="polite" aria-label="Interview conversation" ref={logRef}>
            {history.map((turn, index) => (
              <li key={`${turn.role}-${index}`} className={`mi-bubble mi-bubble--${turn.role}`}>
                <span className="mi-bubble__who">{turn.role === "interviewer" ? "Interviewer" : "You"}</span>
                <span>{turn.text}</span>
              </li>
            ))}
            {busy && (
              <li className="mi-bubble mi-bubble--interviewer" role="status">
                The interviewer is thinking. This can take up to a minute on the free tier.
              </li>
            )}
          </ol>
          {error && <Alert variant="error">{error}</Alert>}
          {retryNeeded && (
            <div className="jm-actions">
              <Button onClick={() => advance(config, history)}>Try again</Button>
            </div>
          )}
          {waitingForAnswer && !busy && (
            <form className="ip-practice" onSubmit={handleSend}>
              <label className="jm-label" htmlFor="mi-answer">Your answer</label>
              <textarea
                id="mi-answer"
                className="jm-textarea ip-practice__input"
                rows={5}
                maxLength={ANSWER_MAX}
                value={answer}
                aria-describedby="mi-answer-hint"
                onChange={(event) => setAnswer(event.target.value)}
                placeholder={voice ? "Press the microphone and speak, or type here" : "Type your answer"}
              />
              <p id="mi-answer-hint" className="jm-hint">
                {answer.length}/{ANSWER_MAX} characters. Edit the text before sending if the microphone misheard you.
              </p>
              {voice && speech.interim && <p className="jm-hint" role="status">Hearing: {speech.interim}</p>}
              {voice && speech.error && <Alert variant="error">{speech.error}</Alert>}
              <div className="jm-actions">
                {voice && (
                  <Button
                    type="button"
                    variant="secondary"
                    aria-pressed={speech.listening}
                    onClick={speech.listening ? speech.stop : speech.start}
                  >
                    {speech.listening ? "Stop microphone" : "Start microphone"}
                  </Button>
                )}
                <Button type="submit">Send answer</Button>
                <Button type="button" variant="ghost" onClick={handleEndEarly}>
                  End interview and get report
                </Button>
              </div>
            </form>
          )}
        </Card>
      )}

      {phase === "report" && report && <InterviewReport report={report} voice={voice} />}
    </DashboardLayout>
  );
}
