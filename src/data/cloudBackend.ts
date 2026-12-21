// The Supabase-backed implementation of Backend, used once someone signs in.
import { FunctionsHttpError } from "@supabase/supabase-js";
import type { User } from "@supabase/supabase-js";
import { changedPreferences, parsePreferences } from "../lib/preferences";
import { FeatureUnavailableError, saveBlob } from "./backend";
import type { Backend, LookupResult } from "./backend";
import {
  database, downloadVehicleDocument, importGarage, inviteVehicleMember, loadGarage, removeVehicle, saveVehicle,
} from "./cloudGarage";
import type { Account, FuelEntry, PersonalDocument, VehicleOffer } from "./types";

const personalColumns = "id,category,title,details,expiry,filename";

// Reads a file as a data URL (personal documents store their attachment inline).
function readAttachment(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read the selected file."));
    reader.readAsDataURL(file);
  });
}

// Edge Functions report problems as JSON { error }; surface that text when present.
async function functionError(error: unknown, fallback: string) {
  if (error instanceof FunctionsHttpError) {
    const body = await error.context.json().catch(() => null);
    if (typeof body?.error === "string") return new Error(body.error);
  }
  return new Error(fallback);
}

export function accountFromUser(user: User): Account {
  const meta = user.user_metadata ?? {};
  return {
    id: user.id,
    email: user.email ?? "",
    displayName: typeof meta.display_name === "string" ? meta.display_name : "",
    theme: meta.theme === "bright" ? "bright" : "dark",
    preferences: parsePreferences(meta.preferences),
  };
}

type FuelRow = {
  id: string; vehicle_id: string; date: string; mileage: number; litres: number | string; cost: number | string;
  full_tank: boolean; station: string; notes: string;
};
const fuelColumns = "id, vehicle_id, date, mileage, litres, cost, full_tank, station, notes";

// Postgres returns numeric columns as strings; convert them back to numbers.
function fuelFromRow(row: FuelRow): FuelEntry {
  return {
    id: row.id, vehicleId: row.vehicle_id, date: row.date, mileage: row.mileage,
    litres: Number(row.litres), cost: Number(row.cost), fullTank: row.full_tank, station: row.station, notes: row.notes,
  };
}

// A missing table means the fuel-log migration hasn't been applied to this project yet.
function fuelError(error: { code?: string; message?: string }) {
  if (error.code === "PGRST205" || error.code === "42P01" || /fuel_entries/.test(error.message ?? "")) {
    return new FeatureUnavailableError("The fuel log");
  }
  return error;
}

export function createCloudBackend(user: User): Backend {
  const db = database();
  const account = accountFromUser(user);
  const avatarPath = `${user.id}/avatar`;
  const avatars = () => db.storage.from("profile-photos");

  return {
    kind: "cloud",
    account,

    loadGarage: () => loadGarage(user.id),
    saveVehicle: (next, previous) => saveVehicle(user.id, next, previous),
    removeVehicle,
    downloadDocument: downloadVehicleDocument,
    importLegacy: (vehicles, existing) => importGarage(user.id, vehicles, existing),

    // Lookups run through an Edge Function so provider credentials never reach the browser.
    async lookUpRegistration(plate) {
      const { data, error } = await db.functions.invoke("vehicle-lookup", { body: { registration: plate } });
      if (error || !data || typeof data !== "object" || !data.make || !data.model) {
        throw new Error("We couldn't find that vehicle. You can enter its details yourself.");
      }
      const text = (value: unknown) => (value === null || value === undefined ? "" : String(value));
      const result: LookupResult = {
        make: text(data.make), model: text(data.model), year: text(data.year), colour: text(data.colour),
        vin: text(data.vin), engineSizeCc: text(data.engineSizeCc), fuelType: text(data.fuelType),
        transmission: text(data.transmission), bodyStyle: text(data.bodyStyle),
        numberOfDoors: text(data.numberOfDoors), numberOfSeats: text(data.numberOfSeats),
        engineNumber: text(data.engineNumber), registrationCounty: text(data.registrationCounty),
      };
      return result;
    },

    inviteMember: inviteVehicleMember,

    async sendCopy({ vehicleId, email, includeReceipts, includeDocuments }) {
      const response = await db.functions.invoke<{ alreadyShared: boolean }>("share-vehicle", {
        body: { vehicleId, email, includeReceipts, includeDocuments },
      });
      if (response.error) throw await functionError(response.error, "The copy could not be sent. Try again.");
      return { alreadyShared: Boolean(response.data?.alreadyShared) };
    },

    async loadOffers() {
      const [copies, invites] = await Promise.all([
        db.rpc("pending_mototrack_vehicle_shares"),
        db.rpc("pending_mototrack_vehicle_invites"),
      ]);
      if (copies.error) throw copies.error;
      if (invites.error) throw invites.error;
      type Row = Omit<VehicleOffer, "kind">;
      return [
        ...((invites.data ?? []) as Row[]).map((offer) => ({ ...offer, kind: "invite" as const })),
        ...((copies.data ?? []) as Row[]).map((offer) => ({ ...offer, kind: "copy" as const })),
      ];
    },

    async respondToOffer(offer, accept) {
      const [name, argument] = !accept
        ? ["decline_mototrack_vehicle_invite", "invite_id"]
        : offer.kind === "copy"
          ? ["accept_mototrack_vehicle_share", "share_id"]
          : ["accept_mototrack_vehicle_invite", "invite_id"];
      const { error } = await db.rpc(name, { [argument]: offer.id });
      if (error) throw error;
    },

    async updateAccount(changes) {
      const data: Record<string, unknown> = {};
      if (changes.displayName !== undefined) data.display_name = changes.displayName;
      if (changes.theme !== undefined) data.theme = changes.theme;
      if (changes.preferences !== undefined) data.preferences = changedPreferences(changes.preferences);
      const { error } = await db.auth.updateUser({ data });
      if (error) throw error;
    },

    async refreshAccount() {
      const { data, error } = await db.auth.getUser();
      if (error) throw error;
      return accountFromUser(data.user);
    },

    async loadAvatar() {
      const { data, error } = await avatars().download(avatarPath);
      return error ? null : data;
    },

    async saveAvatar(file) {
      const result = file
        ? await avatars().upload(avatarPath, file, { upsert: true, cacheControl: "0" })
        : await avatars().remove([avatarPath]);
      if (result.error) throw result.error;
    },

    async signOut() {
      const { error } = await db.auth.signOut();
      if (error) throw error;
    },

    async listPersonalDocuments() {
      const { data, error } = await db.from("personal_documents").select(personalColumns)
        .eq("user_id", user.id).order("created_at", { ascending: false });
      if (error) throw error;
      return data as PersonalDocument[];
    },

    async savePersonalDocument({ file, ...draft }) {
      const values = {
        title: draft.title.trim(), category: draft.category, details: draft.details, expiry: draft.expiry || null,
        ...(file ? { filename: file.name, attachment: await readAttachment(file) } : {}),
      };
      const table = db.from("personal_documents");
      const { data, error } = await (draft.id ? table.update(values).eq("id", draft.id) : table.insert(values))
        .select(personalColumns).single();
      if (error) throw error;
      return data as PersonalDocument;
    },

    async downloadPersonalDocument(doc) {
      const { data, error } = await db.from("personal_documents").select("attachment").eq("id", doc.id).single();
      if (error) throw error;
      const attachment = String(data.attachment ?? "");
      if (!/^data:(application\/pdf|image\/(jpeg|png|webp));base64,/.test(attachment)) throw new Error("This attachment could not be opened.");
      saveBlob(await (await fetch(attachment)).blob(), doc.filename || "document");
    },

    async deletePersonalDocument(doc) {
      const { error } = await db.from("personal_documents").delete().eq("id", doc.id);
      if (error) throw error;
    },

    async listFuel(vehicleId) {
      const { data, error } = await db.from("fuel_entries").select(fuelColumns).eq("vehicle_id", vehicleId)
        .order("date", { ascending: false }).order("mileage", { ascending: false });
      if (error) throw fuelError(error);
      return (data as FuelRow[]).map(fuelFromRow);
    },

    async saveFuel(entry) {
      const values = {
        id: entry.id, vehicle_id: entry.vehicleId, date: entry.date, mileage: entry.mileage, litres: entry.litres,
        cost: entry.cost, full_tank: entry.fullTank, station: entry.station.trim(), notes: entry.notes.trim(),
      };
      const { data, error } = await db.from("fuel_entries").upsert(values).select(fuelColumns).single();
      if (error) throw fuelError(error);
      return fuelFromRow(data as FuelRow);
    },

    async deleteFuel(entry) {
      const { error } = await db.from("fuel_entries").delete().eq("id", entry.id);
      if (error) throw fuelError(error);
    },
  };
}
