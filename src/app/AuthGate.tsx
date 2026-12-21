import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { hasSupabaseConfig, supabase } from "../lib/supabase";
import type { Backend } from "../data/backend";
import { BackendContext } from "../data/backend";
import { createCloudBackend } from "../data/cloudBackend";
import { createDemoBackend, demoExitEvent, demoFlag } from "../data/demoBackend";
import SignInScreen from "../auth/SignInScreen";
import NewPasswordScreen from "../auth/NewPasswordScreen";
import SplashScreen from "../components/SplashScreen";
import App from "./App";

function demoActive() {
  try {
    return localStorage.getItem(demoFlag) === "1";
  } catch {
    return false;
  }
}

// Decides what to show: the sign-in screen, the demo garage, or the signed-in app.
export default function AuthGate() {
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(hasSupabaseConfig);
  const [recovering, setRecovering] = useState(false);
  const [demo, setDemo] = useState<Backend | null>(null);
  const [wantsDemo, setWantsDemo] = useState(demoActive);
  const [startupError, setStartupError] = useState("");

  // Follow the Supabase session (sign in, sign out, token refresh, password recovery).
  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let active = true;
    client.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      setSession(data.session);
      if (error) setStartupError(error.message);
    }).catch(() => {
      if (active) setStartupError("MotoTrack could not check your sign-in. Check your connection and refresh.");
    }).finally(() => {
      if (active) setChecking(false);
    });
    const { data: { subscription } } = client.auth.onAuthStateChange((event, next) => {
      if (!active) return;
      setSession(next);
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  // Start (or resume) demo mode on request.
  useEffect(() => {
    if (!wantsDemo) return;
    let active = true;
    createDemoBackend().then((backend) => {
      if (active) setDemo(backend);
    }).catch(() => {
      if (!active) return;
      setStartupError("Demo mode needs browser storage, which is turned off in this browser.");
      setWantsDemo(false);
    });
    const exit = () => { setDemo(null); setWantsDemo(false); };
    window.addEventListener(demoExitEvent, exit);
    return () => { active = false; window.removeEventListener(demoExitEvent, exit); };
  }, [wantsDemo]);

  // One backend object per signed-in user, so hooks keyed on it reload when the account changes.
  const [cloud, setCloud] = useState<{ userId: string; backend: Backend } | null>(null);
  const userId = session?.user.id;
  if (session && userId !== cloud?.userId) setCloud({ userId: session.user.id, backend: createCloudBackend(session.user) });
  if (!session && cloud) setCloud(null);

  if (recovering && session) return <NewPasswordScreen onDone={() => setRecovering(false)} />;
  if (checking) return <SplashScreen />;

  const backend = session && cloud ? cloud.backend : wantsDemo ? demo : null;
  if (backend) {
    return (
      <BackendContext.Provider value={backend}>
        <App key={`${backend.kind}-${backend.account.id}`} />
      </BackendContext.Provider>
    );
  }
  if (wantsDemo) return <SplashScreen />;

  return (
    <SignInScreen
      configured={hasSupabaseConfig}
      startupError={startupError}
      onTryDemo={() => {
        try {
          localStorage.setItem(demoFlag, "1");
        } catch {
          // Without storage the demo still runs, just not across refreshes.
        }
        setWantsDemo(true);
      }}
    />
  );
}
