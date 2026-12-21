import type { VehicleDetails } from "../../data/types";

// Pulls the editable fields out of a vehicle.
export function detailsOf(vehicle: VehicleDetails): VehicleDetails {
  return {
    type: vehicle.type, make: vehicle.make, model: vehicle.model, year: vehicle.year, registration: vehicle.registration,
    vin: vehicle.vin ?? "", manufactureDate: vehicle.manufactureDate ?? "", colour: vehicle.colour, notes: vehicle.notes,
    imported: vehicle.imported ?? false, engineSizeCc: vehicle.engineSizeCc ?? "", fuelType: vehicle.fuelType ?? "",
    transmission: vehicle.transmission ?? "", bodyStyle: vehicle.bodyStyle ?? "", numberOfDoors: vehicle.numberOfDoors ?? "",
    numberOfSeats: vehicle.numberOfSeats ?? "", engineNumber: vehicle.engineNumber ?? "",
    registrationCounty: vehicle.registrationCounty ?? "", mileage: vehicle.mileage, taxExpiry: vehicle.taxExpiry ?? "",
    testExpiry: vehicle.testExpiry ?? "",
  };
}

// Trims text fields before saving.
export function cleanDetails(draft: VehicleDetails): VehicleDetails {
  const cleaned = { ...draft };
  for (const key of Object.keys(cleaned) as (keyof VehicleDetails)[]) {
    const value = cleaned[key];
    if (typeof value === "string") (cleaned as Record<string, unknown>)[key] = value.trim();
  }
  if (cleaned.type === "Motorcycle") cleaned.testExpiry = "";
  return cleaned;
}
