import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import type { Backend } from "../../data/backend";
import type { Theme } from "../../data/types";
import { applyTheme } from "../../app/theme";

export type AccountState = ReturnType<typeof useAccount>;

// The signed-in person's display name, theme and profile picture, with save helpers.
export function useAccount(backend: Backend) {
  const [displayName, setDisplayNameState] = useState(backend.account.displayName);
  const [theme, setThemeState] = useState<Theme>(backend.account.theme);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarLoading, setAvatarLoading] = useState(true);

  useLayoutEffect(() => applyTheme(theme), [theme]);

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
    const previous = theme;
    setThemeState(next);
    try {
      await backend.updateAccount({ theme: next });
    } catch (error) {
      setThemeState(previous);
      throw error;
    }
  }, [backend, theme]);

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
    setTheme, setDisplayName, setAvatar,
  };
}
