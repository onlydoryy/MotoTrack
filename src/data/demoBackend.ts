// Demo mode: a complete Backend that stores everything in this browser (IndexedDB).
// It lets people try MotoTrack without creating an account. Sharing needs real accounts, so it is disabled.
import { idb } from "../lib/idb";
import { saveBlob } from "./backend";
import type { Backend } from "./backend";
import { demoFuelLog, demoPersonalDocuments, demoSeed } from "./demoSeed";
import { parsePreferences } from "../lib/preferences";
import type { Account, FuelEntry, PersonalDocument, Vehicle } from "./types";

const keys = {
  garage: "garage",
  account: "account",
  avatar: "avatar",
  personal: "personal",
  fuel: (vehicleId: string) => `fuel:${vehicleId}`,
  file: (path: string) => `file:${path}`,
};

// Marks demo mode as active so a page refresh stays in the demo.
export const demoFlag = "mototrack-demo-active";
export const demoExitEvent = "mototrack:demo-exit";

const delay = (ms = 120) => new Promise((resolve) => window.setTimeout(resolve, ms));

function sharingUnavailable(): never {
  throw new Error("Sharing needs a MotoTrack account. Create a free account to share vehicles.");
}

// Object URLs for stored blobs, created once per path.
const urls = new Map<string, string>();
async function fileUrl(path?: string) {
  if (!path) return "";
  const known = urls.get(path);
  if (known) return known;
  const blob = await idb.get<Blob>(keys.file(path));
  if (!blob) return "";
  const url = URL.createObjectURL(blob);
  urls.set(path, url);
  return url;
}

async function storeDataUrl(path: string, dataUrl: string) {
  const blob = await (await fetch(dataUrl)).blob();
  await idb.set(keys.file(path), blob);
  urls.set(path, URL.createObjectURL(blob));
  return path;
}

function filePaths(vehicle?: Vehicle) {
  if (!vehicle) return [];
  return [
    vehicle.imagePath,
    ...vehicle.documents.map((doc) => doc.storagePath),
    ...vehicle.serviceRecords.flatMap((record) => (record.receipts ?? []).map((receipt) => receipt.storagePath)),
  ].filter((path): path is string => Boolean(path));
}

// Removes display-only values before writing the garage to storage.
function stripForStorage(vehicle: Vehicle): Vehicle {
  return {
    ...vehicle,
    image: "",
    documents: vehicle.documents.map((doc) => ({ ...doc, file: undefined })),
    serviceRecords: vehicle.serviceRecords.map((record) => ({
      ...record,
      receipts: (record.receipts ?? []).map((receipt) => ({ ...receipt, image: "" })),
    })),
  };
}

async function readFuel(vehicleId: string) {
  const stored = await idb.get<FuelEntry[]>(keys.fuel(vehicleId));
  if (stored) return stored;
  // Sample vehicles start with a few months of fill-ups.
  const vehicle = (await readGarage()).find((item) => item.id === vehicleId);
  const seeded = vehicle ? demoFuelLog(vehicle) : [];
  await idb.set(keys.fuel(vehicleId), seeded);
  return seeded;
}

async function readGarage() {
  const stored = await idb.get<Vehicle[]>(keys.garage);
  if (stored) return stored;
  const seeded = demoSeed();
  await idb.set(keys.garage, seeded);
  return seeded;
}

async function withUrls(vehicle: Vehicle): Promise<Vehicle> {
  return {
    ...vehicle,
    image: await fileUrl(vehicle.imagePath),
    serviceRecords: await Promise.all(vehicle.serviceRecords.map(async (record) => ({
      ...record,
      receipts: await Promise.all((record.receipts ?? []).map(async (receipt) => ({
        ...receipt, image: await fileUrl(receipt.storagePath),
      }))),
    }))),
  };
}

export async function createDemoBackend(): Promise<Backend> {
  const saved = await idb.get<Partial<Account>>(keys.account);
  const account: Account = {
    id: "demo",
    email: "demo@mototrack.app",
    displayName: saved?.displayName ?? "Demo driver",
    theme: saved?.theme === "bright" ? "bright" : "dark",
    preferences: parsePreferences(saved?.preferences),
  };

  return {
    kind: "demo",
    account,

    async loadGarage() {
      await delay(250);
      return Promise.all((await readGarage()).map(withUrls));
    },

    async saveVehicle(next, previous) {
      await delay();
      const garage = await readGarage();
      const current = garage.find((vehicle) => vehicle.id === next.id);
      if (current && previous && (current.revision ?? 0) !== (previous.revision ?? 0)) {
        throw new Error("This vehicle was changed in another tab. Reload the garage and try again.");
      }
      const prefix = `vehicles/${next.id}`;
      const prepared: Vehicle = { ...next, revision: (next.revision ?? 0) + 1 };

      // Store any new photo, receipts and documents as blobs.
      if (prepared.image.startsWith("data:") && !prepared.imagePath) {
        prepared.imagePath = await storeDataUrl(`${prefix}/photo-${crypto.randomUUID()}`, prepared.image);
      }
      prepared.serviceRecords = await Promise.all(prepared.serviceRecords.map(async (record) => ({
        ...record,
        receipts: await Promise.all((record.receipts ?? []).map(async (receipt) => receipt.storagePath ? receipt : {
          ...receipt, storagePath: await storeDataUrl(`${prefix}/receipts/${receipt.id}`, receipt.image),
        })),
      })));
      prepared.documents = await Promise.all(prepared.documents.map(async ({ file, ...doc }) => {
        if (!file) return doc;
        const storagePath = `${prefix}/documents/${doc.id}`;
        await idb.set(keys.file(storagePath), file);
        return { ...doc, storagePath };
      }));

      // Delete files the vehicle no longer uses.
      const kept = new Set(filePaths(prepared));
      for (const path of filePaths(current)) {
        if (!kept.has(path)) await idb.delete(keys.file(path));
      }

      const stored = stripForStorage(prepared);
      await idb.set(keys.garage, current
        ? garage.map((vehicle) => vehicle.id === next.id ? stored : vehicle)
        : [...garage, stored]);
      return withUrls(stored);
    },

    async removeVehicle(vehicle) {
      await delay();
      const garage = await readGarage();
      const current = garage.find((item) => item.id === vehicle.id);
      for (const path of filePaths(current)) await idb.delete(keys.file(path));
      await idb.set(keys.garage, garage.filter((item) => item.id !== vehicle.id));
      await idb.delete(keys.fuel(vehicle.id));
    },

    async downloadDocument(doc) {
      const blob = doc.storagePath ? await idb.get<Blob>(keys.file(doc.storagePath)) : undefined;
      if (!blob) throw new Error("The original file for this document is not stored.");
      saveBlob(blob, doc.name);
    },

    async lookUpRegistration() {
      await delay(500);
      throw new Error("Registration lookup needs a MotoTrack account. Enter the details yourself instead.");
    },

    inviteMember: async () => sharingUnavailable(),
    sendCopy: async () => sharingUnavailable(),
    loadOffers: async () => [],
    respondToOffer: async () => sharingUnavailable(),

    async updateAccount(changes) {
      Object.assign(account, changes);
      await idb.set(keys.account, { displayName: account.displayName, theme: account.theme, preferences: account.preferences });
    },

    loadAvatar: async () => (await idb.get<Blob>(keys.avatar)) ?? null,
    saveAvatar: async (file) => file ? idb.set(keys.avatar, file) : idb.delete(keys.avatar),

    async signOut() {
      localStorage.removeItem(demoFlag);
      window.dispatchEvent(new Event(demoExitEvent));
    },

    async listPersonalDocuments() {
      const stored = await idb.get<PersonalDocument[]>(keys.personal);
      if (stored) return stored;
      const seeded = demoPersonalDocuments();
      await idb.set(keys.personal, seeded);
      return seeded;
    },

    async savePersonalDocument({ file, ...draft }) {
      const list = (await idb.get<PersonalDocument[]>(keys.personal)) ?? [];
      const id = draft.id || crypto.randomUUID();
      const existing = list.find((doc) => doc.id === id);
      if (file) await idb.set(keys.file(`personal/${id}`), file);
      const saved: PersonalDocument = {
        ...draft, id, title: draft.title.trim(), expiry: draft.expiry || null,
        filename: file?.name ?? existing?.filename ?? null,
      };
      await idb.set(keys.personal, existing ? list.map((doc) => doc.id === id ? saved : doc) : [saved, ...list]);
      return saved;
    },

    async downloadPersonalDocument(doc) {
      const blob = await idb.get<Blob>(keys.file(`personal/${doc.id}`));
      if (!blob) throw new Error("This attachment could not be found.");
      saveBlob(blob, doc.filename || "document");
    },

    async deletePersonalDocument(doc) {
      const list = (await idb.get<PersonalDocument[]>(keys.personal)) ?? [];
      await idb.delete(keys.file(`personal/${doc.id}`));
      await idb.set(keys.personal, list.filter((item) => item.id !== doc.id));
    },

    listFuel: readFuel,

    async saveFuel(entry) {
      const list = await readFuel(entry.vehicleId);
      const exists = list.some((item) => item.id === entry.id);
      await idb.set(keys.fuel(entry.vehicleId), exists ? list.map((item) => item.id === entry.id ? entry : item) : [entry, ...list]);
      return entry;
    },

    async deleteFuel(entry) {
      const list = await readFuel(entry.vehicleId);
      await idb.set(keys.fuel(entry.vehicleId), list.filter((item) => item.id !== entry.id));
    },
  };
}

// Wipes all demo data so the next visit starts from the sample garage again.
export async function resetDemo() {
  for (const key of await idb.keys()) await idb.delete(key);
  urls.forEach((url) => URL.revokeObjectURL(url));
  urls.clear();
}
