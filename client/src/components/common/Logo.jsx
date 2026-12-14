import devtrackLogo from "../../assets/devtrack-logo.png";

export default function Logo({ compact = false, className = "" }) {
  const classes = ["brand-logo", compact && "brand-logo--compact", className]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={classes}>
      <img className="brand-logo__mark" src={devtrackLogo} alt="" width="40" height="40" />
      {!compact && <span className="brand-logo__wordmark">DevTrack</span>}
    </span>
  );
}
