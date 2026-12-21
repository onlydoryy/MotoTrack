import { useState } from "react";
import type { InputHTMLAttributes } from "react";

// A password field with a show/hide toggle.
export default function PasswordInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  return (
    <span className="password-input">
      <input {...props} type={visible ? "text" : "password"} required />
      <button type="button" className="password-toggle" onClick={() => setVisible(!visible)}
        aria-label={visible ? "Hide password" : "Show password"} aria-pressed={visible}>
        {visible ? "Hide" : "Show"}
      </button>
    </span>
  );
}
