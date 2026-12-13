export default function Loader({
  label = "Loading",
  fullScreen = false,
  className = "",
}) {
  const classes = [
    fullScreen ? "loader-screen" : "loader",
    className,
  ].filter(Boolean).join(" ");
  const content = (
    <>
      <span className="loader__spinner" aria-hidden="true" />
      <span>{label}</span>
    </>
  );

  return fullScreen ? (
    <div className={classes} role="status" aria-live="polite">{content}</div>
  ) : (
    <span className={classes} role="status" aria-live="polite">{content}</span>
  );
}
