import { useId } from "react";

export default function InputField({
  id,
  name,
  label,
  type = "text",
  hint,
  error,
  icon,
  endAdornment,
  className = "",
  required = false,
  "aria-describedby": describedBy,
  ...inputProps
}) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedByIds = [describedBy, hintId, errorId].filter(Boolean).join(" ");
  const fieldClasses = ["field", className].filter(Boolean).join(" ");

  return (
    <div className={fieldClasses}>
      <label className="field__label" htmlFor={inputId}>
        {label}
        {required && <span className="field__required" aria-hidden="true"> *</span>}
      </label>
      <div className={`field__control${error ? " field__control--error" : ""}`}>
        {icon && <span className="field__icon" aria-hidden="true">{icon}</span>}
        <input
          {...inputProps}
          id={inputId}
          name={name}
          type={type}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={describedByIds || undefined}
        />
        {endAdornment}
      </div>
      {hint && !error && <p className="field__hint" id={hintId}>{hint}</p>}
      {error && <p className="field__error" id={errorId} role="alert">{error}</p>}
    </div>
  );
}
