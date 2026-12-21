// What each person has switched on, and how they like things shown. Kept in one small store
// so plain helpers (formatting, reminders) and React components always read the same values.
import { useSyncExternalStore } from "react";

export const accents = ["lime", "blue", "teal", "orange", "violet"] as const;
export type Accent = typeof accents[number];

export type Preferences = {
  // Sections. Turning one off hides it; the records behind it are never deleted.
  reminders: boolean;
  renewals: boolean;
  maintenance: boolean;
  spending: boolean;
  mileageChart: boolean;
  recentActivity: boolean;
  insights: boolean;
  fuel: boolean;
  documents: boolean;
  personalDocuments: boolean;
  sharing: boolean;

  // Which reminders to show, and how early.
  remindTax: boolean;
  remindTest: boolean;
  remindMaintenance: boolean;
  remindDocuments: boolean;
  reminderDays: 7 | 14 | 30 | 60 | 90;
  calendarAlertDays: 1 | 3 | 7 | 14 | 30;

  // Appearance
  followSystem: boolean;
  accent: Accent;
  textSize: "small" | "normal" | "large";
  garageLayout: "cards" | "compact";
  animations: boolean;

  // Units and formats. Distances are always stored in km and converted for display.
  distance: "km" | "mi";
  economy: "l100" | "mpg" | "kml";
  currency: "EUR" | "GBP";
  dateFormat: "text" | "numeric" | "iso";

  // Single-key shortcuts (N and /). Ctrl+K always works.
  shortcuts: boolean;
};

export const defaultPreferences: Preferences = {
  reminders: true, renewals: true, maintenance: true, spending: true, mileageChart: true, recentActivity: true,
  insights: true, fuel: true, documents: true, personalDocuments: true, sharing: true,
  remindTax: true, remindTest: true, remindMaintenance: true, remindDocuments: true, reminderDays: 30, calendarAlertDays: 7,
  followSystem: false, accent: "lime", textSize: "normal", garageLayout: "cards", animations: true,
  distance: "km", economy: "l100", currency: "EUR", dateFormat: "text",
  shortcuts: true,
};

// The values allowed for every preference that isn't a simple on/off.
const choices: Partial<Record<keyof Preferences, readonly unknown[]>> = {
  reminderDays: [7, 14, 30, 60, 90], calendarAlertDays: [1, 3, 7, 14, 30],
  accent: accents, textSize: ["small", "normal", "large"], garageLayout: ["cards", "compact"],
  distance: ["km", "mi"], economy: ["l100", "mpg", "kml"], currency: ["EUR", "GBP"], dateFormat: ["text", "numeric", "iso"],
};

const names = Object.keys(defaultPreferences) as (keyof Preferences)[];

// Reads saved preferences, falling back to the default for anything missing or unrecognised.
export function parsePreferences(saved: unknown): Preferences {
  const source = saved && typeof saved === "object" ? saved as Record<string, unknown> : {};
  const result: Record<string, unknown> = { ...defaultPreferences };
  for (const name of names) {
    const value = source[name];
    const allowed = choices[name];
    if (allowed ? allowed.includes(value) : typeof value === "boolean") result[name] = value;
  }
  return result as Preferences;
}

// Only what differs from the defaults needs saving, which keeps the account small.
export function changedPreferences(preferences: Preferences): Partial<Preferences> {
  return Object.fromEntries(names.filter((name) => preferences[name] !== defaultPreferences[name]).map((name) => [name, preferences[name]]));
}

let current = defaultPreferences;
const listeners = new Set<() => void>();

export function getPreferences() {
  return current;
}

// Sets the starting values for an account, before anything has rendered with them.
export function initPreferences(preferences: Preferences) {
  current = preferences;
}

export function setPreferences(preferences: Preferences) {
  current = preferences;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

// The current preferences; the component re-renders when they change.
export function usePreferences() {
  return useSyncExternalStore(subscribe, getPreferences);
}
