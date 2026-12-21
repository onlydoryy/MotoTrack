import { useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { supabase } from "../lib/supabase";
import { errorMessage } from "../data/backend";
import Icon from "../components/Icon";
import type { IconName } from "../components/Icon";
import Logo from "../components/Logo";
import PasswordInput from "./PasswordInput";
import "./auth.css";

type Mode = "login" | "register" | "reset";

const highlights: { icon: IconName; title: string; text: string }[] = [
  { icon: "shieldCheck", title: "Never miss a renewal", text: "Motor tax, NCT and service reminders in one glance." },
  { icon: "history", title: "Full service history", text: "Every service, repair and receipt — ready when you sell." },
  { icon: "users", title: "Share with your household", text: "Keep one record that everyone who drives the car can update." },
];

const copy = {
  login: { title: "Welcome back", text: "Sign in to your garage.", submit: "Sign in" },
  register: { title: "Create your account", text: "Free, private and ready in seconds.", submit: "Create account" },
  reset: { title: "Reset your password", text: "We'll email you a link to choose a new one.", submit: "Send reset link" },
};

type Props = { configured: boolean; startupError: string; onTryDemo: () => void };

// Sign in, register or request a password reset — plus a one-click demo.
export default function SignInScreen({ configured, startupError, onTryDemo }: Props) {
  const [mode, setMode] = useState<Mode>("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(startupError);
  const [message, setMessage] = useState("");

  function switchMode(next: Mode) {
    setMode(next);
    setError("");
    setMessage("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !supabase) return;
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get("email") ?? "").trim();
    const password = String(fields.get("password") ?? "");
    setError("");
    setMessage("");
    if (mode === "register" && password.length < 8) {
      setError("Use a password of at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "register") {
        const { data, error: authError } = await supabase.auth.signUp({ email, password });
        if (authError) throw authError;
        if (!data.session) setMessage("Check your inbox for a confirmation email, then come back here to sign in.");
      } else if (mode === "reset") {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: window.location.origin + window.location.pathname,
        });
        if (authError) throw authError;
        setMessage("If that email has an account, a reset link is on its way.");
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) throw authError;
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-screen">
      <aside className="auth-showcase" aria-hidden="true">
        <Logo size="lg" />
        <div className="auth-showcase-copy">
          <h2>Your vehicles, <span>beautifully organised.</span></h2>
          <ul>
            {highlights.map((item, index) => (
              <li key={item.title} style={{ "--i": index } as CSSProperties}>
                <span className="auth-feature-icon"><Icon name={item.icon} size={20} /></span>
                <span><strong>{item.title}</strong><small>{item.text}</small></span>
              </li>
            ))}
          </ul>
        </div>
        <div className="auth-showcase-road" />
      </aside>

      <main className="auth-panel">
        <div className="auth-card animate-in" key={mode}>
          <div className="auth-mobile-logo"><Logo /></div>
          {configured ? (
            <>
              <h1>{copy[mode].title}</h1>
              <p className="muted">{copy[mode].text}</p>
              <form className="auth-form" onSubmit={submit}>
                <label className="field">
                  <span>Email address</span>
                  <input name="email" type="email" autoComplete="email" placeholder="you@example.com" required autoFocus />
                </label>
                {mode !== "reset" && (
                  <label className="field">
                    <span className="auth-label-row">
                      Password
                      {mode === "login" && <button type="button" className="link-button" onClick={() => switchMode("reset")}>Forgot password?</button>}
                    </span>
                    <PasswordInput name="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "register" ? 8 : undefined} />
                    {mode === "register" && <small>At least 8 characters.</small>}
                  </label>
                )}
                {error && <p className="notice tone-bad" role="alert"><Icon name="alert" />{error}</p>}
                {message && <p className="notice tone-good" role="status"><Icon name="check" />{message}</p>}
                <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={busy}>
                  {busy && <span className="spinner" />}
                  {copy[mode].submit}
                </button>
              </form>
              <p className="auth-switch">
                {mode === "login" ? "New to MotoTrack?" : mode === "register" ? "Already have an account?" : "Remembered it?"}{" "}
                <button type="button" className="link-button" onClick={() => switchMode(mode === "login" ? "register" : "login")}>
                  {mode === "login" ? "Create an account" : "Sign in"}
                </button>
              </p>
            </>
          ) : (
            <>
              <h1>Connect Supabase</h1>
              <p className="muted">
                MotoTrack can't find its Supabase settings. Add <code>VITE_SUPABASE_URL</code> and{" "}
                <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to <code>.env.local</code>, then restart <code>npm run dev</code>.
              </p>
              {error && <p className="notice tone-bad" role="alert"><Icon name="alert" />{error}</p>}
            </>
          )}
          <div className="auth-divider"><span>or</span></div>
          <button type="button" className="btn btn-lg btn-block" onClick={onTryDemo}>
            <Icon name="sparkles" /> Explore the demo garage
          </button>
          <p className="auth-footnote">The demo runs entirely in this browser. No account needed.</p>
        </div>
      </main>
    </div>
  );
}
