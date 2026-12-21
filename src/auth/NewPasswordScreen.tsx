import { useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "../lib/supabase";
import { errorMessage } from "../data/backend";
import Icon from "../components/Icon";
import Logo from "../components/Logo";
import PasswordInput from "./PasswordInput";
import "./auth.css";

// Shown after someone opens a password-reset link: lets them choose a new password.
export default function NewPasswordScreen({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    if (password.length < 8) { setError("Use a password of at least 8 characters."); return; }
    setBusy(true);
    setError("");
    try {
      const { error: authError } = await supabase!.auth.updateUser({ password });
      if (authError) throw authError;
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-screen auth-screen-single">
      <main className="auth-panel">
        <div className="auth-card animate-in">
          <Logo />
          <h1>Choose a new password</h1>
          <p className="muted">You're signed in. Set a new password to finish.</p>
          <form className="auth-form" onSubmit={submit}>
            <label className="field">
              <span>New password</span>
              <PasswordInput name="password" autoComplete="new-password" minLength={8} autoFocus />
            </label>
            {error && <p className="notice tone-bad" role="alert"><Icon name="alert" />{error}</p>}
            <button className="btn btn-primary btn-lg btn-block" disabled={busy}>
              {busy && <span className="spinner" />} Save password
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
