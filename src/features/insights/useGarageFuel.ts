import { useEffect, useState } from "react";
import { useBackend } from "../../data/backend";
import type { FuelEntry, Vehicle } from "../../data/types";

// Every fill-up across the given vehicles. Vehicles whose log can't load (or a server
// without the fuel log yet) simply contribute nothing.
export function useGarageFuel(vehicles: Vehicle[]) {
  const backend = useBackend();
  const [entries, setEntries] = useState<FuelEntry[]>([]);
  const ids = vehicles.map((vehicle) => vehicle.id).join(",");

  useEffect(() => {
    let active = true;
    const list = ids ? ids.split(",") : [];
    Promise.all(list.map((id) => backend.listFuel(id).catch(() => [] as FuelEntry[])))
      .then((logs) => { if (active) setEntries(logs.flat()); });
    return () => { active = false; };
  }, [backend, ids]);

  return entries;
}
