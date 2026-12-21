import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Backend } from "../../data/backend";
import type { Theme } from "../../data/types";
import { applyLook, applyTheme } from "../../app/theme";
import { getPreferences, initPreferences, setPreferences, usePreferences } from "../../lib/preferences";
import type { Preferences } from "../../lib/preferences";

// Whether the phone or computer is set to a light appearance.
const lightMode = window.matchMedia("(prefers-color-scheme: light)");
function watchLightMode(listener: () => void) {
  lightMode.addEventListener("change", listener);
  return () => lightMode.removeEventListener("change", listener);
}

export type AccountState = ReturnType<typeof useAccount>;

// The signed-in person's display name, theme and profile picture, with save helpers.
export function useAccount(backend: Backend) {
  const [displayName, setDisplayNameState] = useState(backend.account.displayName);
  const [chosenTheme, setThemeState] = useState<Theme>(backend.account.theme);
  // Load this account's preferences before anything reads them.
  useState(() => initPreferences(backend.account.preferences));
  const preferences = usePreferences();
  const deviceIsLight = useSyncExternalStore(watchLightMode, () => lightMode.matches);
  const theme: Theme = preferences.followSystem ? (deviceIsLight ? "bright" : "dark") : chosenTheme;
  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarLoading, setAvatarLoading] = useState(true);

  useLayoutEffect(() => applyTheme(theme), [theme]);
  useLayoutEffect(() => applyLook(preferences), [preferences]);

  // Preferences apply at once and save one request at a time, so quick changes can't arrive
  // out of order. If saving fails, they go back to what was last saved.
  const savedPreferences = useRef(backend.account.preferences);
  const saving = useRef<Promise<void> | null>(null);
  const updatePreferences = useCallback((changes: Partial<Preferences>) => {
    async function saveLatest() {
      try {
        while (getPreferences() !== savedPreferences.current) {
          const next = getPreferences();
          await backend.updateAccount({ preferences: next });
          savedPreferences.current = next;
        }
      } catch (error) {
        setPreferences(savedPreferences.current);
        throw error;
      } finally {
        saving.current = null;
      }
    }
    setPreferences({ ...getPreferences(), ...changes });
    saving.current ??= saveLatest();
    return saving.current;
  }, [backend]);

  // Pick up changes made on another device since this one last signed in.
  useEffect(() => {
    let active = true;
    backend.refreshAccount?.().then((latest) => {
      if (!active) return;
      setThemeState((current) => current === backend.account.theme ? latest.theme : current);
      if (saving.current || getPreferences() !== savedPreferences.current) return;
      savedPreferences.current = latest.preferences;
      setPreferences(latest.preferences);
    }).catch(() => {
      // Offline or signed out: the settings already loaded carry on working.
    });
    return () => { active = false; };
  }, [backend]);

  // Load the profile picture once. Object URLs keep the private image out of account metadata.
  useEffect(() => {
    let active = true;
    backend.loadAvatar().then((blob) => {
      if (active && blob) setAvatarUrl(URL.createObjectURL(blob));
    }).catch(() => {
      // No picture yet, or it could not be loaded: initials are shown instead.
    }).finally(() => {
      if (active) setAvatarLoading(false);
    });
    return () => { active = false; };
  }, [backend]);

  useEffect(() => () => { if (avatarUrl) URL.revokeObjectURL(avatarUrl); }, [avatarUrl]);

  // Applies the theme at once and saves it in the background; reverts if saving fails.
  const setTheme = useCallback(async (next: Theme) => {
    const previous = chosenTheme;
    setThemeState(next);
    try {
      // Choosing a theme by hand stops following the device.
      if (getPreferences().followSystem) await updatePreferences({ followSystem: false });
      await backend.updateAccount({ theme: next });
    } catch (error) {
      setThemeState(previous);
      throw error;
    }
  }, [backend, chosenTheme, updatePreferences]);

  const setDisplayName = useCallback(async (next: string) => {
    await backend.updateAccount({ displayName: next });
    setDisplayNameState(next);
  }, [backend]);

  const setAvatar = useCallback(async (file: File | null) => {
    await backend.saveAvatar(file);
    setAvatarUrl(file ? URL.createObjectURL(file) : "");
  }, [backend]);

  const label = displayName || backend.account.email.split("@")[0] || "My account";
  const initials = label.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0] ?? "").join("").toUpperCase();

  return {
    email: backend.account.email,
    displayName, label, initials, theme, avatarUrl, avatarLoading,
    setTheme, setDisplayName, setAvatar, updatePreferences,
  };
}
