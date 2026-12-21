import type { Theme } from "../data/types";

// The last theme is remembered locally too, so the first paint already uses it (see index.html).
const storageKey = "mototrack-theme";

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "bright" ? "#f3f5f7" : "#0a0e13");
  try {
    localStorage.setItem(storageKey, theme);
  } catch {
    // Private browsing can block storage; the theme still applies for this visit.
  }
}

export function rememberedTheme(): Theme {
  try {
    return localStorage.getItem(storageKey) === "bright" ? "bright" : "dark";
  } catch {
    return "dark";
  }
}
