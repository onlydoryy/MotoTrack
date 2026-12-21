// Shared data shapes used across MotoTrack.
import type { Preferences } from "../lib/preferences";

// Supported vehicle categories.
export type VehicleType = "Car" | "Motorcycle" | "Commercial" | "Other";
export const vehicleTypes: VehicleType[] = ["Car", "Motorcycle", "Commercial", "Other"];

// One history entry is either routine maintenance or a repair.
export type ServiceKind = "Service" | "Repair";

// Receipt metadata and its private file. `image` is a display URL (signed URL or data URL).
export type ReceiptAttachment = { id: string; name: string; image: string; storagePath?: string };

// Optional fields allow older saved records to load without breaking.
export type ServiceRecord = {
  id: string;
  date: string;
  description: string;
  mileage: number;
  cost: number;
  kind?: ServiceKind;
  items?: string[];
  trackedItems?: string[];
  garage?: string;
  notes?: string;
  receipts?: ReceiptAttachment[];
};

// A vehicle document can have a private file or be an older filename-only entry.
export type VehicleDocument = {
  id: string;
  name: string;
  dateAdded: string;
  storagePath?: string;
  file?: File;
  folderId?: string | null;
};

export type DocumentFolder = { id: string; name: string };

// An account that shares a vehicle. Every member has the same rights.
export type VehicleMember = { id: string; name: string };

// Complete saved vehicle shape, including service history and document metadata.
export type Vehicle = {
  id: string;
  type: VehicleType;
  make: string;
  model: string;
  year: string;
  registration: string;
  vin: string;
  engineSizeCc: string;
  fuelType: string;
  transmission: string;
  bodyStyle: string;
  numberOfDoors: string;
  numberOfSeats: string;
  engineNumber: string;
  registrationCounty: string;
  manufactureDate: string;
  mileage: number;
  colour: string;
  taxExpiry: string;
  testExpiry: string;
  imported: boolean;
  notes: string;
  image: string;
  imagePath?: string;
  revision?: number;
  dateAdded: number;
  favorite?: boolean;
  members?: VehicleMember[];
  serviceRecords: ServiceRecord[];
  documents: VehicleDocument[];
  documentFolders: DocumentFolder[];
};

// The editable identity fields of a vehicle (everything in the Details form).
export type VehicleDetails = Pick<
  Vehicle,
  "type" | "make" | "model" | "year" | "registration" | "vin" | "manufactureDate" | "colour" | "notes" | "imported"
  | "engineSizeCc" | "fuelType" | "transmission" | "bodyStyle" | "numberOfDoors" | "numberOfSeats" | "engineNumber"
  | "registrationCounty" | "mileage" | "taxExpiry" | "testExpiry"
>;

// "copy": an independent copy of someone's vehicle. "invite": shared access to the same vehicle.
export type VehicleOfferKind = "copy" | "invite";

export type VehicleOffer = {
  id: string;
  kind: VehicleOfferKind;
  make: string;
  model: string;
  colour: string;
  registration: string;
  sender_name: string;
};

export type InviteResult = "invited" | "pending" | "member";

// Personal paperwork that belongs to the account rather than to a vehicle.
export type PersonalDocument = {
  id: string;
  category: string;
  title: string;
  details: string;
  expiry: string | null;
  filename: string | null;
};

// One visit to the pump.
export type FuelEntry = {
  id: string;
  vehicleId: string;
  date: string;
  // Odometer reading in km.
  mileage: number;
  litres: number;
  // Total paid in euro.
  cost: number;
  // Filled to the brim. Consumption is measured between two full fills.
  fullTank: boolean;
  station: string;
  notes: string;
};

export type Theme = "dark" | "bright";

// The signed-in person, independent of where their data lives.
export type Account = {
  id: string;
  email: string;
  displayName: string;
  theme: Theme;
  preferences: Preferences;
};

// Creates an empty vehicle with every field present.
export function blankVehicle(overrides: Partial<Vehicle> = {}): Vehicle {
  return {
    id: crypto.randomUUID(),
    type: "Car",
    make: "", model: "", year: "", registration: "", vin: "",
    engineSizeCc: "", fuelType: "", transmission: "", bodyStyle: "",
    numberOfDoors: "", numberOfSeats: "", engineNumber: "", registrationCounty: "",
    manufactureDate: "", mileage: 0, colour: "", taxExpiry: "", testExpiry: "",
    imported: false, notes: "", image: "", dateAdded: Date.now(),
    serviceRecords: [], documents: [], documentFolders: [],
    ...overrides,
  };
}

// A short human title such as "2018 BMW 320d".
export function vehicleTitle(vehicle: Pick<Vehicle, "make" | "model" | "type">) {
  return [vehicle.make, vehicle.model].filter(Boolean).join(" ") || `New ${vehicle.type.toLowerCase()}`;
}

// Items stored on older records were sometimes only a comma-separated description.
export function recordItems(record: ServiceRecord) {
  if (record.items?.length) return record.items;
  return record.kind === "Repair" ? [record.description] : record.description.split(", ").filter(Boolean);
}
