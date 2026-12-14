import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Alert from "../components/common/Alert.jsx";
import Button from "../components/common/Button.jsx";
import GoogleSignInButton from "../components/common/GoogleSignInButton.jsx";
import InputField from "../components/common/InputField.jsx";
import PasswordField from "../components/common/PasswordField.jsx";
import AuthLayout from "../components/layout/AuthLayout.jsx";
import useAuth from "../hooks/useAuth.js";
import { validateEmail, validateLogin } from "../utils/validators.js";

function getSafeReturnPath(from) {
  const pathname = from?.pathname;

  return typeof pathname === "string" &&
    pathname.startsWith("/") &&
    !pathname.startsWith("//")
    ? pathname
    : "/dashboard";
}

export default function Login() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    login,
    loginWithGoogle,
    sessionExpired,
    sessionError,
    clearSessionExpired,
    notice,
    clearNotice,
  } = useAuth();
  const [values, setValues] = useState({
    email: location.state?.registeredEmail ?? "",
    password: "",
  });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [serverError, setServerError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const alertRef = useRef(null);

  useEffect(() => {
    if (serverError && Object.keys(errors).length === 0) {
      alertRef.current?.focus();
    }
  }, [errors, serverError]);

  function validateField(name, value) {
    if (name === "email") {
      return validateEmail(value);
    }

    if (!value) {
      return "Enter your password.";
    }

    return new TextEncoder().encode(value).length > 72
      ? "Password must not exceed 72 bytes."
      : "";
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setServerError(null);
    clearNotice();

    if (touched[name]) {
      setErrors((current) => ({
        ...current,
        [name]: validateField(name, value),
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
      clearSessionExpired();
      navigate(getSafeReturnPath(location.state?.from), { replace: true });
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

    const nextErrors = validateLogin(values);
    setErrors(nextErrors);
    setTouched({ email: true, password: true });

    if (Object.keys(nextErrors).length > 0) {
      document.getElementById(
        nextErrors.email ? "login-email" : "login-password",
      )?.focus();
      return;
    }

    setIsSubmitting(true);
    setServerError(null);

    try {
      await login({
        email: values.email.trim().toLowerCase(),
        password: values.password,
      });
      clearSessionExpired();
      navigate(getSafeReturnPath(location.state?.from), { replace: true });
    } catch (error) {
      setServerError(error.message || "Sign in failed. Please try again.");
      setErrors(error.fieldErrors ?? {});

      const firstInvalidField = ["email", "password"].find(
        (field) => error.fieldErrors?.[field],
      );
      if (firstInvalidField) {
        requestAnimationFrame(() =>
          document.getElementById(`login-${firstInvalidField}`)?.focus(),
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Sign in"
      description="Sign in to continue to your DevTrack workspace."
    >
      {sessionExpired && (
        <Alert variant="info" toast onClose={clearSessionExpired}>
          Your session expired. Please sign in again.
        </Alert>
      )}

      {sessionError && (
        <Alert variant="error">
          {sessionError.message}
        </Alert>
      )}

      {notice && (
        <Alert variant={notice.type} toast onClose={clearNotice}>
          {notice.message}
        </Alert>
      )}

      {serverError && (
        <div ref={alertRef} tabIndex={-1}>
          <Alert variant="error">{serverError}</Alert>
        </div>
      )}

      <form className="auth-form" noValidate onSubmit={handleSubmit}>
        <div className="auth-form__fields">
          <InputField
            id="login-email"
            name="email"
            label="Email address"
            type="email"
            autoComplete="username"
            placeholder="you@example.com"
            value={values.email}
            onChange={handleChange}
            onBlur={handleBlur}
            error={errors.email}
            required
            autoFocus
          />
          <PasswordField
            id="login-password"
            name="password"
            label="Password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={values.password}
            onChange={handleChange}
            onBlur={handleBlur}
            error={errors.password}
            required
          />
        </div>

        <Button
          type="submit"
          className="auth-form__submit"
          loading={isSubmitting}
          loadingLabel="Signing in"
          disabled={isSubmitting}
        >
          Sign in
        </Button>

        <p className="auth-form__footer">
          New to DevTrack? <Link to="/register">Create an account</Link>
        </p>
      </form>

      <div className="auth-divider" aria-hidden="true">
        <span>or</span>
      </div>
      <GoogleSignInButton
        onCredential={handleGoogleCredential}
        onError={handleGoogleError}
        text="signin_with"
      />
    </AuthLayout>
  );
}
