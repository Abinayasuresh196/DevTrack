import devtrackMark from "../../assets/devtrack-mark.svg?no-inline";

export default function Logo({ compact = false, className = "" }) {
  const classes = ["brand-logo", compact && "brand-logo--compact", className]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={classes}>
      <svg className="brand-logo__mark" viewBox="0 0 48 48" aria-hidden="true">
        <use href={`${devtrackMark}#devtrack-mark`} />
      </svg>
      {!compact && <span className="brand-logo__wordmark">DevTrack</span>}
    </span>
  );
}
