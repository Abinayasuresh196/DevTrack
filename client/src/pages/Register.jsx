import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Alert from "../components/common/Alert.jsx";
import Button from "../components/common/Button.jsx";
import GoogleSignInButton from "../components/common/GoogleSignInButton.jsx";
import InputField from "../components/common/InputField.jsx";
import PasswordField from "../components/common/PasswordField.jsx";
import AuthLayout from "../components/layout/AuthLayout.jsx";
import useAuth from "../hooks/useAuth.js";
import {
  getPasswordRequirements,
  validateEmail,
  validateRegistration,
} from "../utils/validators.js";

const initialValues = {
  name: "",
  email: "",
  password: "",
  confirmPassword: "",
};

const fieldOrder = ["name", "email", "password", "confirmPassword"];

export default function Register() {
  const navigate = useNavigate();
  const { register, loginWithGoogle } = useAuth();
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [serverError, setServerError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const alertRef = useRef(null);
  const requirements = getPasswordRequirements(values.password);

  useEffect(() => {
    if (serverError && Object.keys(errors).length === 0) {
      alertRef.current?.focus();
    }
  }, [errors, serverError]);

  function validateField(name, value, nextValues = values) {
    if (name === "name") {
      const trimmedName = value.trim();
      if (!trimmedName) return "Enter your full name.";
      if (trimmedName.length > 100) return "Name must be 100 characters or fewer.";
      return "";
    }

    if (name === "email") {
      return validateEmail(value);
    }

    const next = { ...nextValues, [name]: value };
    return validateRegistration(next)[name] ?? "";
  }

  function handleChange(event) {
    const { name, value } = event.target;
    const nextValues = { ...values, [name]: value };
    setValues(nextValues);
    setServerError(null);

    if (touched[name]) {
      setErrors((current) => ({
        ...current,
        [name]: validateField(name, value, nextValues),
      }));
    }

    if (name === "password" && touched.confirmPassword) {
      setErrors((current) => ({
        ...current,
        confirmPassword:
          nextValues.confirmPassword === value
            ? ""
            : "Passwords do not match.",
      }));
    }
  }

  function handleBlur(event) {
    const { name, value } = event.target;
    setTouched((current) => ({ ...current, [name]: true }));
    setErrors((current) => ({
      ...current,
      [name]: validateField(name, value),
    }));
  }

  async function handleGoogleCredential(credential) {
    setServerError(null);

    try {
      await loginWithGoogle(credential);
      navigate("/dashboard", { replace: true });
    } catch (error) {
      setServerError(error.message || "Google sign-in failed. Please try again.");
    }
  }

  function handleGoogleError(message) {
    setServerError(message);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    const nextErrors = validateRegistration(values);
    setErrors(nextErrors);
    setTouched({
      name: true,
      email: true,
      password: true,
      confirmPassword: true,
    });

    const firstInvalidField = fieldOrder.find((field) => nextErrors[field]);
    if (firstInvalidField) {
      document.getElementById(`register-${firstInvalidField}`)?.focus();
      return;
    }

    setIsSubmitting(true);
    setServerError(null);

    try {
      await register({
        name: values.name.trim(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
      });
      setSuccess(true);
    } catch (error) {
      const nextServerErrors = { ...(error.fieldErrors ?? {}) };
      if (error.status === 409) {
        nextServerErrors.email = error.message;
      }
      setErrors((current) => ({ ...current, ...nextServerErrors }));
      setServerError(error.message || "Registration failed. Please try again.");

      const firstInvalidField = fieldOrder.find(
        (field) => nextServerErrors[field],
      );
      if (firstInvalidField) {
        requestAnimationFrame(() =>
          document.getElementById(`register-${firstInvalidField}`)?.focus(),
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  if (success) {
    return (
      <AuthLayout
        eyebrow="You're on your way"
        title="Account created"
        description="Your account was created successfully. Sign in to continue."
      >
        <Alert variant="success">
          Registration is complete. You can now sign in to DevTrack.
        </Alert>
        <Button
          onClick={() =>
            navigate("/login", {
              replace: true,
              state: { registeredEmail: values.email.trim().toLowerCase() },
            })
          }
        >
          Go to login
        </Button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="Get started"
      title="Create your account"
      description="Set up your secure DevTrack sign-in."
    >
      {serverError && (
        <div ref={alertRef} tabIndex={-1}>
          <Alert variant="error">{serverError}</Alert>
        </div>
      )}

      <form className="auth-form" noValidate onSubmit={handleSubmit}>
        <div className="auth-form__fields">
          <div className="auth-form__row">
            <InputField
              id="register-name"
              name="name"
              label="Full name"
              autoComplete="name"
              placeholder="Your name"
              value={values.name}
              onChange={handleChange}
              onBlur={handleBlur}
              error={errors.name}
              required
              autoFocus
            />
            <InputField
              id="register-email"
              name="email"
              label="Email address"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={values.email}
              onChange={handleChange}
              onBlur={handleBlur}
              error={errors.email}
              required
            />
          </div>
          <div className="auth-form__row">
            <PasswordField
              id="register-password"
              name="password"
              label="Password"
              autoComplete="new-password"
              placeholder="Create a password"
              value={values.password}
              onChange={handleChange}
              onBlur={handleBlur}
              error={errors.password}
              required
            />
            <PasswordField
              id="register-confirmPassword"
              name="confirmPassword"
              label="Confirm password"
              autoComplete="new-password"
              placeholder="Enter your password again"
              value={values.confirmPassword}
              onChange={handleChange}
              onBlur={handleBlur}
              error={errors.confirmPassword}
              required
            />
          </div>
          <ul className="password-requirements" aria-label="Password requirements">
            {requirements.map(({ key, label, met }) => (
              <li
                className={met ? "password-requirements__item--met" : ""}
                key={key}
              >
                <span aria-hidden="true">{met ? "✓" : "○"}</span>
                <span>{label}</span>
                <span className="sr-only">{met ? "Met" : "Not met"}</span>
              </li>
            ))}
          </ul>
        </div>

        <Button
          type="submit"
          className="auth-form__submit"
          loading={isSubmitting}
          loadingLabel="Creating account"
          disabled={isSubmitting}
        >
          Create account
        </Button>

        <p className="auth-form__footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </form>

      <div className="auth-divider" aria-hidden="true">
        <span>or</span>
      </div>
      <GoogleSignInButton
        onCredential={handleGoogleCredential}
        onError={handleGoogleError}
        text="signup_with"
      />
    </AuthLayout>
  );
}
