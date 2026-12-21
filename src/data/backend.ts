import { createContext, useContext } from "react";
import type {
  Account, FuelEntry, InviteResult, PersonalDocument, Theme, Vehicle, VehicleDocument, VehicleOffer,
} from "./types";

// Details a registration lookup can fill in on the Add vehicle form.
export type LookupResult = Partial<Pick<Vehicle,
  "make" | "model" | "year" | "colour" | "vin" | "engineSizeCc" | "fuelType" | "transmission"
  | "bodyStyle" | "numberOfDoors" | "numberOfSeats" | "engineNumber" | "registrationCounty">>;

export type SendCopyOptions = { vehicleId: string; email: string; includeReceipts: boolean; includeDocuments: boolean };

export type PersonalDocumentDraft = Omit<PersonalDocument, "filename"> & { file: File | null };

// Everything the UI needs from storage. The cloud backend talks to Supabase;
// the demo backend keeps everything in this browser so the app can be tried without an account.
export interface Backend {
  kind: "cloud" | "demo";
  account: Account;

  // Garage
  loadGarage(): Promise<Vehicle[]>;
  saveVehicle(next: Vehicle, previous?: Vehicle): Promise<Vehicle>;
  removeVehicle(vehicle: Vehicle): Promise<void>;
  downloadDocument(doc: VehicleDocument): Promise<void>;
  importLegacy?(vehicles: Vehicle[], existing: Vehicle[]): Promise<void>;
  lookUpRegistration(plate: string): Promise<LookupResult>;

  // Sharing
  inviteMember(vehicleId: string, email: string): Promise<InviteResult>;
  sendCopy(options: SendCopyOptions): Promise<{ alreadyShared: boolean }>;
  loadOffers(): Promise<VehicleOffer[]>;
  respondToOffer(offer: VehicleOffer, accept: boolean): Promise<void>;

  // Account
  updateAccount(changes: Partial<Pick<Account, "displayName" | "theme" | "preferences">>): Promise<void>;
  // The latest saved account, in case another device changed it.
  refreshAccount?(): Promise<Account>;
  loadAvatar(): Promise<Blob | null>;
  saveAvatar(file: File | null): Promise<void>;
  signOut(): Promise<void>;

  // Personal documents (licence, insurance and so on)
  listPersonalDocuments(): Promise<PersonalDocument[]>;
  savePersonalDocument(draft: PersonalDocumentDraft): Promise<PersonalDocument>;
  downloadPersonalDocument(doc: PersonalDocument): Promise<void>;
  deletePersonalDocument(doc: PersonalDocument): Promise<void>;

  // Fuel log, stored apart from the garage so fill-ups save instantly.
  listFuel(vehicleId: string): Promise<FuelEntry[]>;
  saveFuel(entry: FuelEntry): Promise<FuelEntry>;
  deleteFuel(entry: FuelEntry): Promise<void>;
}

// Thrown when the server is missing a feature's database tables (a migration hasn't been applied yet).
export class FeatureUnavailableError extends Error {
  constructor(feature: string) {
    super(`${feature} isn't set up on the server yet.`);
    this.name = "FeatureUnavailableError";
  }
}

export const BackendContext = createContext<Backend | null>(null);

export function useBackend() {
  const backend = useContext(BackendContext);
  if (!backend) throw new Error("useBackend must be used inside <BackendContext.Provider>.");
  return backend;
}

// Turns any thrown value into a readable message.
export function errorMessage(error: unknown, fallback = "Something went wrong. Please try again.") {
  if (error && typeof error === "object" && "message" in error && typeof error.message === "string" && error.message) {
    return error.message;
  }
  return fallback;
}

// Saves a Blob to the user's device with the given file name.
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Valid Irish registration, e.g. 08-C-12345 or 191-D-123 (dashes and spaces optional).
export function normalisePlate(input: string) {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}
export function isIrishPlate(plate: string) {
  return /^[0-9]{2,3}[A-Z]{1,2}[0-9]{1,6}$/.test(normalisePlate(plate));
}

export type { Theme };
