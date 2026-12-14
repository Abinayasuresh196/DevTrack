import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Button from "./Button.jsx";

const TOAST_DURATION_MS = 6000;

/**
 * Error and success messages appear as a toast in the bottom-right corner and dismiss themselves
 * after a few seconds. Informational banners stay inline unless `toast` is set.
 */
export default function Alert({
  variant = "info",
  title,
  children,
  onClose,
  className = "",
  toast = variant !== "info",
}) {
  const [visible, setVisible] = useState(true);
  const region = toast && typeof document !== "undefined" ? document.getElementById("toast-region") : null;
  const asToast = Boolean(region);
  // Keep the latest onClose without restarting the timer on every parent render.
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!asToast) return undefined;
    const timer = setTimeout(() => {
      setVisible(false);
      onCloseRef.current?.();
    }, TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [asToast]);

  const classes = ["alert", `alert--${variant}`, asToast ? "alert--toast" : "", className]
    .filter(Boolean)
    .join(" ");

  const content = (
    <div
      className={classes}
      role={variant === "error" ? "alert" : "status"}
      aria-live={variant === "error" ? "assertive" : "polite"}
    >
      <div className="alert__content">
        {title && <p className="alert__title">{title}</p>}
        <div>{children}</div>
      </div>
      {(onClose || asToast) && (
        <Button
          className="alert__close"
          variant="ghost"
          aria-label="Dismiss message"
          onClick={() => {
            setVisible(false);
            onClose?.();
          }}
        >
          ×
        </Button>
      )}
    </div>
  );

  if (!asToast) return content;
  return visible ? createPortal(content, region) : null;
}
