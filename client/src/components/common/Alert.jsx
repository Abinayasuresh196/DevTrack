import Button from "./Button.jsx";

export default function Alert({
  variant = "info",
  title,
  children,
  onClose,
  className = "",
}) {
  const classes = ["alert", `alert--${variant}`, className]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={classes}
      role={variant === "error" ? "alert" : "status"}
      aria-live={variant === "error" ? "assertive" : "polite"}
    >
      <div className="alert__content">
        {title && <p className="alert__title">{title}</p>}
        <div>{children}</div>
      </div>
      {onClose && (
        <Button
          className="alert__close"
          variant="ghost"
          aria-label="Dismiss message"
          onClick={onClose}
        >
          ×
        </Button>
      )}
    </div>
  );
}
