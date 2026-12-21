// Date helpers for expiry tracking (motor tax, NCT, insurance and so on).
import { getPreferences } from "./preferences";

export type Tone = "good" | "warning" | "bad" | "neutral";

export type ExpiryStatus = {
  tone: Tone;
  label: string;
  // Whole days until expiry (negative when expired); null when no date is recorded.
  daysLeft: number | null;
};

// How many days before expiry something counts as "due soon".
export const dueSoonDays = () => getPreferences().reminderDays;

const dayMs = 86_400_000;

// Days from today until the given YYYY-MM-DD date (inclusive of that day).
export function daysUntil(isoDate: string): number | null {
  if (!isoDate) return null;
  const target = new Date(`${isoDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / dayMs);
}

// Turns an expiry date into a traffic-light status with a friendly label.
export function expiryStatus(isoDate: string): ExpiryStatus {
  const daysLeft = daysUntil(isoDate);
  if (daysLeft === null) return { tone: "neutral", label: "Not recorded", daysLeft };
  if (daysLeft < 0) return { tone: "bad", label: "Expired", daysLeft };
  if (daysLeft <= dueSoonDays()) return { tone: "warning", label: "Due soon", daysLeft };
  return { tone: "good", label: "Valid", daysLeft };
}

// "in 12 days", "today", "3 days ago"
export function relativeDays(daysLeft: number) {
  if (daysLeft === 0) return "today";
  if (daysLeft === 1) return "tomorrow";
  if (daysLeft === -1) return "yesterday";
  const amount = Math.abs(daysLeft);
  const unit = amount >= 60 ? `${Math.round(amount / 30)} months` : `${amount} days`;
  return daysLeft > 0 ? `in ${unit}` : `${unit} ago`;
}
