import Card from "../common/Card.jsx";

function paceNote(wpm) {
  if (wpm === null || wpm === undefined) return "Pace was not measured (it needs voice answers of at least 5 seconds).";
  if (wpm < 110) return `About ${wpm} words per minute: a little slow. A comfortable range is roughly 110 to 160.`;
  if (wpm > 160) return `About ${wpm} words per minute: a little fast. A comfortable range is roughly 110 to 160.`;
  return `About ${wpm} words per minute: within a comfortable range of roughly 110 to 160.`;
}

function List({ title, items }) {
  return (
    <section className="jm-block">
      <h4>{title}</h4>
      {items?.length ? (
        <ul className="jm-suggestions">{items.map((item, index) => <li key={index}>{item}</li>)}</ul>
      ) : <p className="job-match__none">Nothing listed.</p>}
    </section>
  );
}

export default function InterviewReport({ report, voice }) {
  const { metrics } = report;
  return (
    <div className="ip-results">
      <Card className="ip-group" as="section" aria-labelledby="mi-report-heading">
        <h3 id="mi-report-heading">Interview report</h3>
        <ul className="mi-scores" aria-label="Scores">
          <li><span>Overall</span><strong>Score: {report.overallScore}/10</strong></li>
          <li><span>Technical</span><strong>Score: {report.technicalScore}/10</strong></li>
          <li><span>Communication</span><strong>Score: {report.communicationScore}/10</strong></li>
        </ul>
        <p>{report.summary}</p>
      </Card>

      <Card className="ip-group" as="section" aria-labelledby="mi-comm-heading">
        <h3 id="mi-comm-heading">Communication</h3>
        <div className="jm-columns">
          <section className="jm-block"><h4>Clarity</h4><p>{report.clarityFeedback || "No feedback."}</p></section>
          <section className="jm-block"><h4>Structure (STAR)</h4><p>{report.structureFeedback || "No feedback."}</p></section>
        </div>
        <dl className="mi-metrics">
          <div>
            <dt>Filler words</dt>
            <dd>{metrics.fillerTotal} in {metrics.totalWords} words ({metrics.fillersPer100Words} per 100 words)</dd>
          </div>
          <div>
            <dt>Most used</dt>
            <dd>{metrics.topFillers.length ? metrics.topFillers.map((f) => `${f.word} (${f.count})`).join(", ") : "None found"}</dd>
          </div>
          <div><dt>Pace</dt><dd>{paceNote(metrics.wordsPerMinute)}</dd></div>
        </dl>
        <p className="jm-hint">
          Filler words and pace are counted from the text of your answers.
          {voice
            ? " Browser speech recognition often leaves out \"um\" and \"uh\", so real filler use may be higher."
            : " Pace is only measured in voice mode."}
        </p>
      </Card>

      <div className="jm-columns">
        <List title="Strengths" items={report.strengths} />
        <List title="Improvements" items={report.improvements} />
      </div>

      <Card className="ip-group" as="section" aria-labelledby="mi-per-heading">
        <h3 id="mi-per-heading">Answer by answer</h3>
        <ol className="ip-list">
          {report.perAnswer.map((item, index) => (
            <li key={index} className="ip-question">
              <h4 className="ip-question__text">{item.question}</h4>
              <p className="ip-feedback__score">Score: {item.score}/10</p>
              <p>{item.feedback}</p>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
