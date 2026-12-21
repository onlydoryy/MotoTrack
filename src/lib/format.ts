// Display formatting with Irish conventions, following the units and formats chosen in Settings.
import { getPreferences } from "./preferences";
import { distanceUnit, fromKm } from "./units";

const numberFormat = new Intl.NumberFormat("en-IE");
const money = (currency: string, digits?: number) =>
  new Intl.NumberFormat("en-IE", { style: "currency", currency, currencyDisplay: "narrowSymbol", maximumFractionDigits: digits });
const currencyFormats = {
  EUR: { full: money("EUR"), compact: money("EUR", 0) },
  GBP: { full: money("GBP"), compact: money("GBP", 0) },
};
const dateFormats = {
  text: new Intl.DateTimeFormat("en-IE", { day: "numeric", month: "short", year: "numeric" }),
  numeric: new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }),
};

// 12345 → "12,345"
export function formatNumber(value: number) {
  return numberFormat.format(value);
}

// 12345 km → "12,345 km" or "7,671 mi"
export function formatMileage(value: number) {
  return `${numberFormat.format(fromKm(value))} ${distanceUnit()}`;
}

// 49.5 → "€49.50"; whole euros when `compact` is set.
export function formatCurrency(value: number, compact = false) {
  const formats = currencyFormats[getPreferences().currency];
  return (compact ? formats.compact : formats.full).format(value);
}

export function currencySymbol() {
  return getPreferences().currency === "GBP" ? "£" : "€";
}

// "2025-03-14" → "14 Mar 2025", "14/03/2025" or unchanged. Invalid or empty input returns "".
export function formatDate(isoDate: string) {
  if (!isoDate) return "";
  const date = new Date(`${isoDate.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(date.getTime())) return isoDate;
  const style = getPreferences().dateFormat;
  return style === "iso" ? isoDate.slice(0, 10) : dateFormats[style].format(date);
}

// Today's date as YYYY-MM-DD in local time.
export function todayIso() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

// "1 record" / "3 records"
export function plural(count: number, singular: string, pluralForm = `${singular}s`) {
  return `${numberFormat.format(count)} ${count === 1 ? singular : pluralForm}`;
}

// File sizes for upload hints, e.g. 2097152 → "2 MB".
export function formatBytes(bytes: number) {
  if (bytes >= 1024 * 1024) return `${Math.round(bytes / 1024 / 1024)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
