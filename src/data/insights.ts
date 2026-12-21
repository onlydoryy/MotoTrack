// Derived numbers for dashboards: reminders, spending and mileage.
import { daysUntil, expiryStatus } from "../lib/dates";
import { getPreferences } from "../lib/preferences";
import type { Tone } from "../lib/dates";
import { maintenanceSchedule } from "./maintenance";
import type { FuelEntry, PersonalDocument, Vehicle } from "./types";
import { vehicleTitle } from "./types";
import type { CalendarEvent } from "../lib/calendar";

// ---------- Reminders ----------

export type Reminder = {
  id: string;
  // The vehicle it belongs to; null for personal documents such as a licence.
  vehicleId: string | null;
  title: string;
  // Secondary line, e.g. the vehicle or document name.
  subtitle?: string;
  // The due date (ISO), when known.
  detail: string;
  tone: Tone;
  // Sort key: lower means more urgent.
  urgency: number;
  kind: "tax" | "test" | "maintenance" | "document";
};

// The kinds of reminder switched on in Settings.
function wantedReminders(): Record<Reminder["kind"], boolean> {
  const prefs = getPreferences();
  return {
    tax: prefs.renewals && prefs.remindTax, test: prefs.renewals && prefs.remindTest,
    maintenance: prefs.maintenance && prefs.remindMaintenance, document: prefs.personalDocuments && prefs.remindDocuments,
  };
}

// Whether there is any kind of reminder left to show.
export function remindersOn() {
  return getPreferences().reminders && Object.values(wantedReminders()).some(Boolean);
}

// The name of the roadworthiness test for a vehicle type, or null when none applies.
export function testName(vehicle: Pick<Vehicle, "type">) {
  if (vehicle.type === "Motorcycle") return null;
  return vehicle.type === "Commercial" ? "CVRT" : "NCT";
}

// Everything that needs attention soon (or is overdue) across the given vehicles.
export function reminders(vehicles: Vehicle[], documents: PersonalDocument[] = []): Reminder[] {
  const list: Reminder[] = [];
  for (const doc of documents) {
    const status = expiryStatus(doc.expiry ?? "");
    if (status.tone !== "bad" && status.tone !== "warning") continue;
    list.push({
      id: `document-${doc.id}`, vehicleId: null, kind: "document",
      title: `${doc.category || "Document"} ${status.tone === "bad" ? "expired" : "expires soon"}`,
      subtitle: doc.title, detail: doc.expiry ?? "", tone: status.tone, urgency: status.daysLeft ?? 0,
    });
  }
  for (const vehicle of vehicles) {
    const checks: { kind: "tax" | "test"; label: string; date: string }[] = [
      { kind: "tax", label: "Motor tax", date: vehicle.taxExpiry },
    ];
    const test = testName(vehicle);
    if (test) checks.push({ kind: "test", label: test, date: vehicle.testExpiry });
    for (const check of checks) {
      const status = expiryStatus(check.date);
      if (status.tone !== "bad" && status.tone !== "warning") continue;
      list.push({
        id: `${vehicle.id}-${check.kind}`, vehicleId: vehicle.id, kind: check.kind,
        title: `${check.label} ${status.tone === "bad" ? "expired" : "due"}`,
        detail: check.date, tone: status.tone, urgency: status.daysLeft ?? 0,
      });
    }
    for (const item of maintenanceSchedule(vehicle)) {
      if (item.tone === "good") continue;
      list.push({
        id: `${vehicle.id}-${item.item}`, vehicleId: vehicle.id, kind: "maintenance",
        title: `${item.item} ${item.tone === "bad" ? "overdue" : "due soon"}`,
        detail: item.dueDate, tone: item.tone,
        urgency: Math.min(item.daysLeft ?? 999, item.kmLeft !== null ? item.kmLeft / 50 : 999),
      });
    }
  }
  const wanted = wantedReminders();
  return list.filter((item) => wanted[item.kind]).sort((a, b) => a.urgency - b.urgency);
}

// Upcoming renewal dates, limited to the kinds of reminder switched on in Settings.
export function wantedRenewalEvents(vehicles: Vehicle[], documents: PersonalDocument[]) {
  const wanted = wantedReminders();
  return renewalEvents(vehicles, documents).filter((event) => wanted[event.kind]);
}

type RenewalEvent = CalendarEvent & { kind: "tax" | "test" | "document" };

// Calendar events for every recorded renewal date that is today or later.
export function renewalEvents(vehicles: Vehicle[], documents: PersonalDocument[] = []): RenewalEvent[] {
  const events: RenewalEvent[] = [];
  const alertDays = getPreferences().calendarAlertDays;
  for (const vehicle of vehicles) {
    const name = `${vehicleTitle(vehicle)}${vehicle.registration ? ` (${vehicle.registration})` : ""}`;
    const test = testName(vehicle);
    const dates = [
      { key: "tax" as const, label: "Motor tax", date: vehicle.taxExpiry },
      ...(test ? [{ key: "test" as const, label: test, date: vehicle.testExpiry }] : []),
    ];
    for (const item of dates) {
      if ((daysUntil(item.date) ?? -1) < 0) continue;
      events.push({
        kind: item.key, alertDays, uid: `${vehicle.id}-${item.key}`, date: item.date, title: `${item.label} due · ${name}`,
        description: `${item.label} for ${name} expires today. Logged in MotoTrack.`,
      });
    }
  }
  for (const doc of documents) {
    if (!doc.expiry || (daysUntil(doc.expiry) ?? -1) < 0) continue;
    events.push({ kind: "document", alertDays, uid: `document-${doc.id}`, date: doc.expiry, title: `${doc.title} expires`, description: `${doc.category}: ${doc.title}` });
  }
  return events.sort((a, b) => a.date.localeCompare(b.date));
}

// ---------- Spending ----------

export type MonthTotal = { key: string; label: string; total: number };

export type Spending = {
  total: number;
  last12Months: number;
  thisYear: number;
  recordCount: number;
  averagePerRecord: number;
  // Euro per kilometre across the recorded history, or null with too little data.
  costPerKm: number | null;
  months: MonthTotal[];
  services: number;
  repairs: number;
  // Fuel spend over the whole log, and the number of fill-ups (0 when no fuel is passed in).
  fuel: number;
  fillCount: number;
};

const monthLabel = new Intl.DateTimeFormat("en-IE", { month: "short" });

// Running costs for the given vehicles. Pass their fill-ups to include fuel in every figure.
export function spending(vehicles: Vehicle[], monthCount = 12, fuelEntries: FuelEntry[] = []): Spending {
  const records = vehicles.flatMap((vehicle) => vehicle.serviceRecords);
  const ids = new Set(vehicles.map((vehicle) => vehicle.id));
  const fills = fuelEntries.filter((entry) => ids.has(entry.vehicleId));
  // Everything that cost money, as dated amounts.
  const costs = [
    ...records.map((record) => ({ date: record.date, cost: record.cost || 0 })),
    ...fills.map((entry) => ({ date: entry.date, cost: entry.cost || 0 })),
  ];
  const fuel = fills.reduce((sum, entry) => sum + entry.cost, 0);
  const total = costs.reduce((sum, item) => sum + item.cost, 0);
  const year = String(new Date().getFullYear());

  // Build the last `monthCount` calendar months, oldest first.
  const months: MonthTotal[] = [];
  const cursor = new Date();
  cursor.setDate(1);
  cursor.setMonth(cursor.getMonth() - (monthCount - 1));
  for (let index = 0; index < monthCount; index++) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
    months.push({ key, label: monthLabel.format(cursor), total: 0 });
    cursor.setMonth(cursor.getMonth() + 1);
  }
  const byKey = new Map(months.map((month) => [month.key, month]));
  for (const item of costs) {
    const month = byKey.get(item.date.slice(0, 7));
    if (month) month.total += item.cost;
  }

  // Cost per km uses the spread of recorded mileage per vehicle.
  let distance = 0;
  for (const vehicle of vehicles) {
    const readings = [
      ...vehicle.serviceRecords.map((record) => record.mileage),
      ...fills.filter((entry) => entry.vehicleId === vehicle.id).map((entry) => entry.mileage),
    ].filter((value) => value > 0);
    if (readings.length) distance += Math.max(vehicle.mileage, ...readings) - Math.min(...readings);
  }

  return {
    total,
    last12Months: months.reduce((sum, month) => sum + month.total, 0),
    thisYear: costs.filter((item) => item.date.startsWith(year)).reduce((sum, item) => sum + item.cost, 0),
    recordCount: records.length,
    averagePerRecord: records.length ? (total - fuel) / records.length : 0,
    costPerKm: distance >= 500 && total > 0 ? total / distance : null,
    months,
    services: records.filter((record) => record.kind !== "Repair").length,
    repairs: records.filter((record) => record.kind === "Repair").length,
    fuel,
    fillCount: fills.length,
  };
}

// ---------- Mileage ----------

export type MileagePoint = { date: string; mileage: number };

// Odometer readings over time, from service history plus the current reading.
export function mileageHistory(vehicle: Vehicle): MileagePoint[] {
  const points = vehicle.serviceRecords
    .filter((record) => record.mileage > 0 && record.date)
    .map((record) => ({ date: record.date, mileage: record.mileage }));
  const sorted = points.sort((a, b) => a.date.localeCompare(b.date) || a.mileage - b.mileage);
  const last = sorted[sorted.length - 1];
  if (vehicle.mileage > 0 && (!last || vehicle.mileage > last.mileage)) {
    sorted.push({ date: new Date().toISOString().slice(0, 10), mileage: vehicle.mileage });
  }
  return sorted;
}

// Average kilometres driven per year, from the first to the latest reading.
export function yearlyDistance(points: MileagePoint[]) {
  if (points.length < 2) return null;
  const first = points[0];
  const last = points[points.length - 1];
  const days = -(daysUntil(first.date) ?? 0) + (daysUntil(last.date) ?? 0);
  if (days < 60) return null;
  return Math.round(((last.mileage - first.mileage) / days) * 365);
}
