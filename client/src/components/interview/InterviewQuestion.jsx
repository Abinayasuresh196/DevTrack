import { useId, useState } from "react";
import Alert from "../common/Alert.jsx";
import Button from "../common/Button.jsx";
import { evaluateInterviewAnswer } from "../../services/aiService.js";

const ANSWER_MAX = 4000;

function List({ title, items, id }) {
  return (
    <section aria-labelledby={id}>
      <h5 id={id}>{title}</h5>
      {items?.length ? (
        <ul>{items.map((item, index) => <li key={`${id}-${index}`}>{item}</li>)}</ul>
      ) : <p className="job-match__none">Nothing listed.</p>}
    </section>
  );
}

export default function InterviewQuestion({ item, jobRole }) {
  const uid = useId();
  const [showAnswer, setShowAnswer] = useState(false);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState(null);

  async function handleFeedback(event) {
    event.preventDefault();
    setError("");
    if (!answer.trim()) {
      setError("Write your answer first.");
      return;
    }
    setLoading(true);
    try {
      setFeedback(await evaluateInterviewAnswer({ question: item.question, answer, jobRole }));
    } catch (requestError) {
      setError(requestError.message || "Feedback could not be generated.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <li className="ip-question">
      <h4 className="ip-question__text">{item.question}</h4>

      <button
        type="button"
        className="ip-toggle"
        aria-expanded={showAnswer}
        aria-controls={`${uid}-suggested`}
        onClick={() => setShowAnswer((open) => !open)}
      >
        {showAnswer ? "Hide suggested answer" : "Show suggested answer"}
      </button>
      {showAnswer && (
        <div id={`${uid}-suggested`} className="ip-answer">{item.suggestedAnswer}</div>
      )}

      <form className="ip-practice" onSubmit={handleFeedback}>
        <label className="jm-label" htmlFor={`${uid}-answer`}>Practice: your answer</label>
        <textarea
          id={`${uid}-answer`}
          className="jm-textarea ip-practice__input"
          rows={5}
          maxLength={ANSWER_MAX}
          value={answer}
          disabled={loading}
          aria-describedby={`${uid}-count`}
          onChange={(event) => setAnswer(event.target.value)}
          placeholder="Type your answer here"
        />
        <p id={`${uid}-count`} className="jm-hint">{answer.length}/{ANSWER_MAX} characters</p>
        <div className="jm-actions">
          <Button type="submit" variant="secondary" loading={loading} loadingLabel="Getting feedback…">
            Get feedback
          </Button>
        </div>
        {error && <Alert variant="error">{error}</Alert>}
      </form>

      {feedback && (
        <div className="ip-feedback" role="region" aria-label="Feedback on your answer">
          <p className="ip-feedback__score">Score: {feedback.score}/10</p>
          <div className="ip-feedback__lists">
            <List title="Strengths" items={feedback.strengths} id={`${uid}-strengths`} />
            <List title="Improvements" items={feedback.improvements} id={`${uid}-improvements`} />
          </div>
          <section aria-labelledby={`${uid}-better`}>
            <h5 id={`${uid}-better`}>Suggested answer</h5>
            <p className="ip-answer">{feedback.suggestedAnswer}</p>
          </section>
        </div>
      )}
    </li>
  );
}
