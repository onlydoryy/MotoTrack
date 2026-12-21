// Sample vehicles for demo mode. Dates are relative to today so reminders always look realistic.
import { blankVehicle } from "./types";
import type { FuelEntry, PersonalDocument, ServiceRecord, Vehicle } from "./types";

function isoDaysFromNow(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function service(daysAgo: number, mileage: number, cost: number, items: string[], garage: string, notes = ""): ServiceRecord {
  return {
    id: crypto.randomUUID(), date: isoDaysFromNow(-daysAgo), description: items.join(", "), mileage, cost,
    kind: "Service", items, trackedItems: items, garage, notes, receipts: [],
  };
}

function repair(daysAgo: number, mileage: number, cost: number, description: string, garage: string, notes = ""): ServiceRecord {
  return {
    id: crypto.randomUUID(), date: isoDaysFromNow(-daysAgo), description, mileage, cost,
    kind: "Repair", items: [description], trackedItems: [], garage, notes, receipts: [],
  };
}

export function demoSeed(): Vehicle[] {
  const now = Date.now();
  return [
    blankVehicle({
      type: "Car", make: "Volkswagen", model: "Golf 1.6 TDI", year: "2017", registration: "171-D-20484",
      colour: "Indium Grey", fuelType: "Diesel", transmission: "Manual", bodyStyle: "Hatchback",
      engineSizeCc: "1598", numberOfDoors: "5", numberOfSeats: "5", registrationCounty: "Dublin",
      mileage: 148_250, taxExpiry: isoDaysFromNow(74), testExpiry: isoDaysFromNow(19),
      notes: "Timing belt done at 120k. Winter tyres stored at home.",
      favorite: true, dateAdded: now - 3_000_000,
      serviceRecords: [
        service(32, 148_100, 189.5, ["Engine oil", "Oil filter", "Air filter", "Cabin / pollen filter"], "Northside Motors"),
        repair(140, 143_900, 420, "Replaced front brake discs and pads", "Northside Motors", "Squealing under braking."),
        service(390, 131_400, 245, ["Engine oil", "Oil filter", "Fuel filter", "Brake fluid"], "Northside Motors"),
        repair(520, 126_800, 95, "Replaced rear wiper motor", "DIY"),
        service(760, 118_200, 610, ["Timing belt / chain inspection", "Engine oil", "Oil filter", "Coolant"], "VW Main Dealer"),
      ],
      documentFolders: [{ id: crypto.randomUUID(), name: "NCT reports" }, { id: crypto.randomUUID(), name: "Insurance" }],
    }),
    blankVehicle({
      type: "Motorcycle", make: "Honda", model: "CB500F", year: "2019", registration: "191-KK-1123",
      colour: "Grand Prix Red", fuelType: "Petrol", transmission: "Manual", engineSizeCc: "471",
      mileage: 21_480, taxExpiry: isoDaysFromNow(-6),
      notes: "Chain adjusted every 1,000 km.", dateAdded: now - 2_000_000,
      serviceRecords: [
        service(45, 21_300, 35, ["Chain cleaning", "Chain lubrication", "Chain slack adjustment"], "DIY"),
        service(300, 18_000, 165, ["Engine oil", "Oil filter", "Spark plugs", "Brake fluid"], "Two Wheels Garage"),
        repair(410, 16_400, 230, "Rear tyre puncture – replaced tyre", "Two Wheels Garage"),
      ],
    }),
  ];
}

// Sample personal documents: an insurance policy close to renewal and a long-valid licence.
export function demoPersonalDocuments(): PersonalDocument[] {
  return [
    { id: "demo-insurance", category: "Insurance policy", title: "Car insurance · Golf", details: "Policy MT-204-118 · Comprehensive", expiry: isoDaysFromNow(24), filename: null },
    { id: "demo-licence", category: "Driving licence", title: "Full licence (A, B)", details: "", expiry: isoDaysFromNow(2140), filename: null },
  ];
}

// About five months of realistic fill-ups for the sample vehicles, ending near today's odometer.
export function demoFuelLog(vehicle: Vehicle): FuelEntry[] {
  const plans: Record<string, { count: number; gap: number; tank: number; per100: number; price: number; stations: string[] }> = {
    "171-D-20484": { count: 12, gap: 13, tank: 46, per100: 5.3, price: 1.72, stations: ["Circle K Naas Rd", "Applegreen M7", "Maxol Clondalkin"] },
    "191-KK-1123": { count: 7, gap: 21, tank: 15, per100: 4.2, price: 1.79, stations: ["Applegreen Kilkenny", "Top Oil Callan"] },
  };
  const plan = plans[vehicle.registration];
  if (!plan) return [];
  const entries: FuelEntry[] = [];
  let mileage = vehicle.mileage - 60;
  for (let index = 0; index < plan.count; index++) {
    // Small, repeatable variation so the economy chart has some shape.
    const wobble = Math.sin(index * 1.7) * 0.35;
    const litres = Math.round((plan.tank * (0.78 + Math.cos(index) * 0.08)) * 100) / 100;
    const distance = Math.round((litres / (plan.per100 + wobble)) * 100);
    const price = plan.price + Math.sin(index * 0.9) * 0.04;
    entries.push({
      id: crypto.randomUUID(), vehicleId: vehicle.id, date: isoDaysFromNow(-(index * plan.gap + 2)), mileage, litres,
      cost: Math.round(litres * price * 100) / 100, fullTank: index !== 4, station: plan.stations[index % plan.stations.length], notes: "",
    });
    mileage -= distance;
  }
  return entries;
}
