import { forwardRef } from "react";

const Button = forwardRef(function Button({
  as: Component = "button",
  variant = "primary",
  type = "button",
  loading = false,
  loadingLabel = "Loading",
  disabled = false,
  className = "",
  children,
  ...buttonProps
}, ref) {
  const classes = ["button", `button--${variant}`, className]
    .filter(Boolean)
    .join(" ");

  return (
    <Component
      {...buttonProps}
      ref={ref}
      type={Component === "button" ? type : undefined}
      className={classes}
      disabled={Component === "button" ? disabled || loading : undefined}
      aria-busy={loading || undefined}
    >
      {loading && <span className="button__spinner" aria-hidden="true" />}
      <span>{loading ? loadingLabel : children}</span>
    </Component>
  );
});

export default Button;
