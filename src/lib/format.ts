// Display formatting with Irish conventions.

const numberFormat = new Intl.NumberFormat("en-IE");
const currencyFormat = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });
const compactCurrency = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const dateFormat = new Intl.DateTimeFormat("en-IE", { day: "numeric", month: "short", year: "numeric" });

// 12345 → "12,345"
export function formatNumber(value: number) {
  return numberFormat.format(value);
}

// 12345 → "12,345 km"
export function formatMileage(value: number) {
  return `${numberFormat.format(value)} km`;
}

// 49.5 → "€49.50"; whole euros when `compact` is set.
export function formatCurrency(value: number, compact = false) {
  return (compact ? compactCurrency : currencyFormat).format(value);
}

// "2025-03-14" → "14 Mar 2025". Invalid or empty input returns "".
export function formatDate(isoDate: string) {
  if (!isoDate) return "";
  const date = new Date(`${isoDate.slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? isoDate : dateFormat.format(date);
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
