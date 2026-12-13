import { useState } from "react";
import Button from "./Button.jsx";
import InputField from "./InputField.jsx";

export default function PasswordField({ label = "Password", ...fieldProps }) {
  const [visible, setVisible] = useState(false);
  const toggleLabel = visible ? "Hide password" : "Show password";

  return (
    <InputField
      {...fieldProps}
      label={label}
      type={visible ? "text" : "password"}
      endAdornment={
        <Button
          className="password-toggle"
          variant="ghost"
          type="button"
          aria-label={toggleLabel}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? "Hide" : "Show"}
        </Button>
      }
    />
  );
}
