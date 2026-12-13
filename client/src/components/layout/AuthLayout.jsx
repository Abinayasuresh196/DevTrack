import Logo from "../common/Logo.jsx";

const brandPoints = [
  "A calmer space for your next career step",
  "Private sign-in with secure sessions",
  "Track applications, statuses, and deadlines",
];

export default function AuthLayout({ eyebrow, title, description, children }) {
  return (
    <div className="auth-layout">
      <aside className="auth-brand" aria-label="About DevTrack">
        <Logo />
        <div className="auth-brand__message">
          <p className="eyebrow">Your career journey, thoughtfully</p>
          <h1>Make room for what comes next.</h1>
          <p className="auth-brand__description">
            A focused home for your internship and job-search journey.
          </p>
          <ul className="auth-brand__points">
            {brandPoints.map((point) => (
              <li key={point}>
                <span aria-hidden="true">✓</span>
                {point}
              </li>
            ))}
          </ul>
        </div>
        <p className="auth-brand__footnote">
          Your progress starts with one small step.
        </p>
      </aside>

      <main className="auth-main">
        <section className="auth-panel" aria-labelledby="auth-panel-title">
          <div className="auth-panel__heading">
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            <h2 id="auth-panel-title">{title}</h2>
            {description && <p>{description}</p>}
          </div>
          {children}
        </section>
      </main>
    </div>
  );
}
