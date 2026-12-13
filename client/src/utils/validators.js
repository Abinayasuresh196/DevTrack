const emailPattern =
  /^(?:[A-Za-z0-9_'+-]+\.)*[A-Za-z0-9_'+-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9-]*\.)+[A-Za-z]{2,}$/;

export function validateEmail(value) {
  const email = value.trim();

  if (!email) {
    return "Enter your email address.";
  }

  if (email.length > 254 || !emailPattern.test(email)) {
    return "Enter a valid email address.";
  }

  return "";
}

export function getPasswordRequirements(password) {
  return [
    { key: "length", label: "At least 8 characters", met: password.length >= 8 },
    { key: "lowercase", label: "A lowercase letter", met: /[a-z]/.test(password) },
    { key: "uppercase", label: "An uppercase letter", met: /[A-Z]/.test(password) },
    { key: "number", label: "A number", met: /\d/.test(password) },
    {
      key: "byteLimit",
      label: "No more than 72 UTF-8 bytes",
      met: new TextEncoder().encode(password).length <= 72,
    },
  ];
}

export function validateLogin(values) {
  const errors = {};
  const emailError = validateEmail(values.email);

  if (emailError) {
    errors.email = emailError;
  }

  if (!values.password) {
    errors.password = "Enter your password.";
  } else if (new TextEncoder().encode(values.password).length > 72) {
    errors.password = "Password must not exceed 72 bytes.";
  }

  return errors;
}

export function validateRegistration(values) {
  const errors = {};
  const name = values.name.trim();
  const emailError = validateEmail(values.email);

  if (!name) {
    errors.name = "Enter your full name.";
  } else if (name.length > 100) {
    errors.name = "Name must be 100 characters or fewer.";
  }

  if (emailError) {
    errors.email = emailError;
  }

  const requirements = getPasswordRequirements(values.password);
  const failedRequirement = requirements.find((requirement) => !requirement.met);

  if (failedRequirement) {
    errors.password =
      failedRequirement.key === "byteLimit"
        ? "Password must not exceed 72 bytes."
        : "Password must include at least 8 characters, a lowercase letter, an uppercase letter, and a number.";
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = "Confirm your password.";
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
}
