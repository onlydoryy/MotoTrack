// Converts distances and fuel economy to the units chosen in Settings.
// Everything is stored in km and litres, so switching units never changes a record.
import { getPreferences } from "./preferences";

const kmPerMile = 1.609344;
// Litres per 100 km ↔ miles per imperial gallon.
const mpgFactor = 282.481;

export function distanceUnit() {
  return getPreferences().distance;
}

export function distanceName() {
  return distanceUnit() === "mi" ? "miles" : "kilometres";
}

// Stored km → a whole number in the chosen unit.
export function fromKm(km: number) {
  return Math.round(distanceUnit() === "mi" ? km / kmPerMile : km);
}

// A typed reading → km. If it matches a reading we already hold, that exact value is kept,
// so rounding to miles and back can't nudge the odometer.
export function toKm(reading: number, ...knownKm: (number | undefined)[]) {
  const known = knownKm.find((km) => km !== undefined && fromKm(km) === reading);
  if (known !== undefined) return known;
  return Math.round(distanceUnit() === "mi" ? reading * kmPerMile : reading);
}

// Cost (or anything else) per km → per chosen unit.
export function perDistance(perKm: number) {
  return distanceUnit() === "mi" ? perKm * kmPerMile : perKm;
}

export function economyUnit() {
  return { l100: "L/100 km", mpg: "mpg", kml: "km/L" }[getPreferences().economy];
}

// Litres per 100 km → the chosen economy unit.
export function toEconomy(per100: number) {
  const unit = getPreferences().economy;
  return unit === "mpg" ? mpgFactor / per100 : unit === "kml" ? 100 / per100 : per100;
}

// Only L/100 km improves as it goes down.
export function lowerIsBetter() {
  return getPreferences().economy === "l100";
}
