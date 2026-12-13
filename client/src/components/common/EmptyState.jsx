export default function EmptyState({
  title,
  children,
  action,
  className = "",
}) {
  const classes = ["empty-state", className].filter(Boolean).join(" ");

  return (
    <section className={classes} aria-labelledby="empty-state-title">
      <div className="empty-state__mark" aria-hidden="true">✓</div>
      <h2 id="empty-state-title">{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </section>
  );
}
