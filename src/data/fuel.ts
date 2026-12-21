// Fuel economy and cost calculations for a vehicle's fuel log.
import type { FuelEntry } from "./types";

export type EconomyPoint = {
  // The full fill that closes the measured stretch.
  entryId: string;
  date: string;
  mileage: number;
  // Litres per 100 km over the stretch since the previous full fill.
  per100: number;
};

export type FuelStats = {
  fillCount: number;
  totalLitres: number;
  totalCost: number;
  // Spend over the last 365 days.
  lastYearCost: number;
  // Average euro per litre across all fill-ups (weighted by litres).
  averagePrice: number | null;
  // Average litres per 100 km over every measured stretch (distance-weighted).
  averagePer100: number | null;
  // The most recent measured stretch.
  latestPer100: number | null;
  // Fuel cost per 100 km, from the average consumption and price.
  costPer100: number | null;
  // Distance covered by measured stretches.
  trackedKm: number;
  economy: EconomyPoint[];
};

// Oldest first by odometer, then date, so stretches are measured in the order they were driven.
export function chronological(entries: FuelEntry[]) {
  return [...entries].sort((a, b) => a.mileage - b.mileage || a.date.localeCompare(b.date));
}

// Consumption is measured "full to full": every litre added after one full fill, up to and
// including the next full fill, was burned over the distance between the two.
export function economyPoints(entries: FuelEntry[]): EconomyPoint[] {
  const points: EconomyPoint[] = [];
  let lastFull: FuelEntry | null = null;
  let litresSince = 0;
  for (const entry of chronological(entries)) {
    if (!lastFull) {
      if (entry.fullTank) lastFull = entry;
      continue;
    }
    litresSince += entry.litres;
    if (!entry.fullTank) continue;
    const distance = entry.mileage - lastFull.mileage;
    // Ignore impossible stretches (typos, or two fills at the same reading).
    if (distance > 0) {
      const per100 = (litresSince / distance) * 100;
      if (per100 > 0.5 && per100 < 60) points.push({ entryId: entry.id, date: entry.date, mileage: entry.mileage, per100 });
    }
    lastFull = entry;
    litresSince = 0;
  }
  return points;
}

export function fuelStats(entries: FuelEntry[]): FuelStats {
  const economy = economyPoints(entries);
  const totalLitres = entries.reduce((sum, entry) => sum + entry.litres, 0);
  const totalCost = entries.reduce((sum, entry) => sum + entry.cost, 0);
  const yearAgo = new Date();
  yearAgo.setFullYear(yearAgo.getFullYear() - 1);
  const cutoff = yearAgo.toISOString().slice(0, 10);
  const lastYearCost = entries.filter((entry) => entry.date >= cutoff).reduce((sum, entry) => sum + entry.cost, 0);

  // Distance-weighted average: total litres over total km of the measured stretches.
  const ordered = chronological(entries);
  let trackedKm = 0;
  let trackedLitres = 0;
  for (const point of economy) {
    const index = ordered.findIndex((entry) => entry.id === point.entryId);
    let start = index - 1;
    while (start >= 0 && !ordered[start].fullTank) start--;
    if (start < 0) continue;
    trackedKm += point.mileage - ordered[start].mileage;
    trackedLitres += ordered.slice(start + 1, index + 1).reduce((sum, entry) => sum + entry.litres, 0);
  }

  const priced = entries.filter((entry) => entry.cost > 0);
  const pricedLitres = priced.reduce((sum, entry) => sum + entry.litres, 0);
  const averagePrice = pricedLitres > 0 ? priced.reduce((sum, entry) => sum + entry.cost, 0) / pricedLitres : null;
  const averagePer100 = trackedKm > 0 ? (trackedLitres / trackedKm) * 100 : null;

  return {
    fillCount: entries.length,
    totalLitres,
    totalCost,
    lastYearCost,
    averagePrice,
    averagePer100,
    latestPer100: economy.length ? economy[economy.length - 1].per100 : null,
    costPer100: averagePer100 !== null && averagePrice !== null ? averagePer100 * averagePrice : null,
    trackedKm,
    economy,
  };
}
