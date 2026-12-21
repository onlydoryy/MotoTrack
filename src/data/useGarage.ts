import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage } from "./backend";
import type { Backend } from "./backend";
import { legacyGarageKey, legacyVehicles } from "./legacyGarage";
import type { Vehicle } from "./types";

// Keep the current object for vehicles that have not changed, so photos are not reloaded
// with fresh signed URLs on every background refresh.
function keepUnchanged(current: Vehicle[], loaded: Vehicle[]) {
  const previous = new Map(current.map((vehicle) => [vehicle.id, vehicle]));
  return loaded.map((vehicle) => {
    const known = previous.get(vehicle.id);
    const same = known && known.revision === vehicle.revision && known.favorite === vehicle.favorite
      && JSON.stringify(known.members ?? []) === JSON.stringify(vehicle.members ?? []);
    return same ? known : vehicle;
  });
}

// Vehicles saved in this browser by very old versions of MotoTrack, waiting to be imported.
function readLegacy() {
  try {
    const raw = localStorage.getItem(legacyGarageKey);
    const records = raw ? legacyVehicles(raw) : [];
    return raw && records.length ? { raw, records } : null;
  } catch {
    return null;
  }
}

export type Garage = ReturnType<typeof useGarage>;

// Loads the garage, keeps it fresh, and saves changes one at a time.
export function useGarage(backend: Backend) {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [ready, setReady] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [legacy, setLegacy] = useState(() => backend.importLegacy ? readLegacy() : null);
  const writing = useRef(false);
  // Bumped by every local write so a background refresh that overlapped it is discarded.
  const writeVersion = useRef(0);
  const latest = useRef(vehicles);
  useEffect(() => { latest.current = vehicles; }, [vehicles]);

  useEffect(() => {
    let active = true;
    backend.loadGarage().then((loaded) => {
      if (!active) return;
      setVehicles(loaded);
      setReady(true);
    }).catch((err: unknown) => {
      if (active) setError(errorMessage(err, "Your garage could not be loaded."));
    });
    return () => { active = false; };
  }, [backend, loadAttempt]);

  // Pick up edits made by people who share a vehicle, or on another device.
  useEffect(() => {
    if (!ready || backend.kind !== "cloud") return;
    let active = true;
    let loading = false;

    async function refresh() {
      if (document.hidden || loading || writing.current) return;
      const started = writeVersion.current;
      loading = true;
      try {
        const loaded = await backend.loadGarage();
        if (active && started === writeVersion.current && !writing.current) {
          setVehicles((current) => keepUnchanged(current, loaded));
        }
      } catch {
        // The next refresh can recover from a temporary connection failure.
      } finally {
        loading = false;
      }
    }

    const timer = window.setInterval(() => void refresh(), 30000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [backend, ready]);

  const reload = useCallback(() => {
    setError("");
    setReady(false);
    setLoadAttempt((attempt) => attempt + 1);
  }, []);

  // Runs one write at a time. Returns true on success; failures are reported through `error`.
  const perform = useCallback(async (operation: () => Promise<void>) => {
    if (writing.current) return false;
    writing.current = true;
    writeVersion.current++;
    setBusy(true);
    setError("");
    try {
      await operation();
      return true;
    } catch (err) {
      setError(errorMessage(err));
      return false;
    } finally {
      writing.current = false;
      writeVersion.current++;
      setBusy(false);
    }
  }, []);

  const save = useCallback((next: Vehicle) => perform(async () => {
    const previous = latest.current.find((vehicle) => vehicle.id === next.id);
    const saved = await backend.saveVehicle(next, previous);
    setVehicles((current) => previous
      ? current.map((vehicle) => vehicle.id === saved.id ? saved : vehicle)
      : [...current, saved]);
  }), [backend, perform]);

  const remove = useCallback((vehicle: Vehicle) => perform(async () => {
    await backend.removeVehicle(vehicle);
    setVehicles((current) => current.filter(({ id }) => id !== vehicle.id));
  }), [backend, perform]);

  const importLocal = useCallback(() => {
    if (!legacy || !backend.importLegacy) return Promise.resolve(false);
    return perform(async () => {
      if (localStorage.getItem(legacyGarageKey) !== legacy.raw) {
        setLegacy(null);
        throw new Error("The browser records have changed. Refresh the page to check for records to import.");
      }
      await backend.importLegacy!(legacy.records, latest.current);
      setVehicles(await backend.loadGarage());
      try {
        if (localStorage.getItem(legacyGarageKey) === legacy.raw) localStorage.removeItem(legacyGarageKey);
      } catch {
        // Stable imported IDs allow a retry if browser storage is unavailable.
      }
      setLegacy(null);
    });
  }, [backend, legacy, perform]);

  return {
    vehicles, ready, busy, error, reload, save, remove, perform, importLocal,
    clearError: () => setError(""),
    legacyCount: legacy?.records.length ?? 0,
  };
}
