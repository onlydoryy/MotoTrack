import { useCallback, useEffect, useState } from "react";
import { errorMessage, FeatureUnavailableError, useBackend } from "../../data/backend";
import type { FuelEntry } from "../../data/types";

// Loads one vehicle's fuel log and keeps it in sync after saves and deletes.
export function useFuelLog(vehicleId: string) {
  const backend = useBackend();
  const [entries, setEntries] = useState<FuelEntry[]>([]);
  const [ready, setReady] = useState(false);
  // True when the server doesn't have the fuel-log table yet.
  const [unavailable, setUnavailable] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setEntries(await backend.listFuel(vehicleId));
      setError("");
      setUnavailable(false);
    } catch (caught) {
      if (caught instanceof FeatureUnavailableError) setUnavailable(true);
      else setError(errorMessage(caught, "The fuel log couldn't load."));
    } finally {
      setReady(true);
    }
  }, [backend, vehicleId]);

  useEffect(() => {
    // Loading is async, so the state updates happen after this effect returns.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const save = useCallback(async (entry: FuelEntry) => {
    const saved = await backend.saveFuel(entry);
    setEntries((current) => {
      const others = current.filter((item) => item.id !== saved.id);
      return [saved, ...others].sort((a, b) => b.date.localeCompare(a.date) || b.mileage - a.mileage);
    });
    return saved;
  }, [backend]);

  const remove = useCallback(async (entry: FuelEntry) => {
    await backend.deleteFuel(entry);
    setEntries((current) => current.filter((item) => item.id !== entry.id));
  }, [backend]);

  return { entries, ready, unavailable, error, reload: load, save, remove };
}

export type FuelLog = ReturnType<typeof useFuelLog>;
