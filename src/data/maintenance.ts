// Maintenance presets and the schedule that tracks when each job is next due.
import type { Vehicle, VehicleType } from "./types";
import { daysUntil, dueSoonDays } from "../lib/dates";
import type { Tone } from "../lib/dates";

export type MaintenanceGroup = { title: string; items: string[] };

// Searchable preset jobs, grouped by the type of maintenance they belong to.
const generalGroups: MaintenanceGroup[] = [
  { title: "Filters", items: ["Oil filter", "Air filter", "Fuel filter", "Cabin / pollen filter"] },
  { title: "Fluids", items: ["Engine oil", "Coolant", "Brake fluid", "Gearbox oil", "Differential oil", "Power steering fluid"] },
  { title: "Brakes & tyres", items: ["Brake pads", "Brake discs", "Tyre replacement", "Tyre rotation", "Wheel alignment"] },
  { title: "Engine & electrics", items: ["Spark plugs", "Timing belt / chain inspection", "Auxiliary belt", "Battery", "Air conditioning regas"] },
  { title: "Other", items: ["Wipers", "Bulbs", "General inspection"] },
];

const motorcycleGroups: MaintenanceGroup[] = [
  { title: "Chain & final drive", items: ["Chain cleaning", "Chain lubrication", "Chain slack adjustment", "Chain and sprocket wear inspection", "Chain and sprocket replacement", "Drive belt inspection", "Shaft final-drive oil change"] },
  { title: "Engine & filters", items: ["Engine oil", "Oil filter", "Air filter", "Fuel filter", "Spark plugs", "Valve clearance check / adjustment", "Carburettor synchronisation", "Coolant"] },
  { title: "Brakes & tyres", items: ["Brake pads", "Brake discs", "Brake fluid", "Brake caliper service", "Front tyre replacement", "Rear tyre replacement", "Tyre pressure and tread check"] },
  { title: "Suspension & bearings", items: ["Fork oil change", "Fork seal replacement", "Steering head bearing check", "Wheel bearing check", "Swingarm and linkage bearing service"] },
  { title: "Controls & electrics", items: ["Clutch cable adjustment", "Throttle cable adjustment", "Clutch fluid change", "Battery"] },
];

export function maintenanceGroups(type: VehicleType) {
  return type === "Motorcycle" ? motorcycleGroups : generalGroups;
}

// Typical intervals, used to suggest when a job is next due. Months and/or kilometres;
// whichever comes first wins. These are general guidance, not manufacturer schedules.
type Interval = { months?: number; km?: number };
const carIntervals: Record<string, Interval> = {
  "Engine oil": { months: 12, km: 15_000 },
  "Oil filter": { months: 12, km: 15_000 },
  "Air filter": { months: 24, km: 30_000 },
  "Fuel filter": { months: 24, km: 40_000 },
  "Cabin / pollen filter": { months: 12, km: 20_000 },
  "Brake fluid": { months: 24 },
  "Coolant": { months: 48 },
  "Spark plugs": { months: 48, km: 60_000 },
  "Timing belt / chain inspection": { months: 60, km: 100_000 },
  "Tyre rotation": { km: 10_000 },
  "Air conditioning regas": { months: 24 },
  "Wipers": { months: 12 },
};
const motorcycleIntervals: Record<string, Interval> = {
  "Engine oil": { months: 12, km: 6_000 },
  "Oil filter": { months: 12, km: 12_000 },
  "Air filter": { months: 24, km: 18_000 },
  "Spark plugs": { months: 24, km: 12_000 },
  "Brake fluid": { months: 24 },
  "Coolant": { months: 36 },
  "Chain lubrication": { km: 800 },
  "Chain slack adjustment": { km: 1_000 },
  "Valve clearance check / adjustment": { km: 24_000 },
  "Fork oil change": { months: 24, km: 20_000 },
};

export type ScheduleItem = {
  item: string;
  lastDate: string;
  lastMileage: number;
  // Projected due date / mileage (either can be missing when the interval has no such limit).
  dueDate: string;
  dueMileage: number | null;
  daysLeft: number | null;
  kmLeft: number | null;
  tone: Tone;
  // 0–1 share of the interval already used, for progress bars.
  progress: number;
};

function addMonths(isoDate: string, months: number) {
  const date = new Date(`${isoDate}T12:00:00`);
  date.setMonth(date.getMonth() + months);
  return date.toISOString().slice(0, 10);
}

// For each tracked job with a known interval, work out when it is next due.
export function maintenanceSchedule(vehicle: Vehicle): ScheduleItem[] {
  const intervals = vehicle.type === "Motorcycle" ? motorcycleIntervals : carIntervals;
  const latest = new Map<string, { date: string; mileage: number }>();
  for (const record of vehicle.serviceRecords) {
    for (const item of record.trackedItems ?? record.items ?? []) {
      const known = latest.get(item);
      if (!known || record.date > known.date) latest.set(item, { date: record.date, mileage: record.mileage });
    }
  }

  const items: ScheduleItem[] = [];
  for (const [item, last] of latest) {
    const interval = intervals[item];
    if (!interval) continue;
    const dueDate = interval.months ? addMonths(last.date, interval.months) : "";
    const dueMileage = interval.km ? last.mileage + interval.km : null;
    const daysLeft = dueDate ? daysUntil(dueDate) : null;
    const kmLeft = dueMileage !== null ? dueMileage - vehicle.mileage : null;

    const timeShare = interval.months && daysLeft !== null ? 1 - daysLeft / (interval.months * 30.4) : 0;
    const kmShare = interval.km && kmLeft !== null ? 1 - kmLeft / interval.km : 0;
    const progress = Math.max(0, Math.min(1, Math.max(timeShare, kmShare)));

    const overdue = (daysLeft !== null && daysLeft < 0) || (kmLeft !== null && kmLeft < 0);
    const soon = (daysLeft !== null && daysLeft <= dueSoonDays())
      || (kmLeft !== null && interval.km !== undefined && kmLeft <= interval.km * 0.1);
    items.push({
      item, lastDate: last.date, lastMileage: last.mileage, dueDate, dueMileage, daysLeft, kmLeft, progress,
      tone: overdue ? "bad" : soon ? "warning" : "good",
    });
  }
  return items.sort((a, b) => b.progress - a.progress);
}
