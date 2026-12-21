import type { Vehicle } from "../../data/types";
import type { Garage } from "../../data/useGarage";
import { useUi } from "../../components/ui";
import { formatMileage } from "../../lib/format";
import { distanceName, distanceUnit, fromKm, toKm } from "../../lib/units";

// Asks for a new odometer reading and saves it. Readings can't go backwards.
export function useMileageUpdate(vehicle: Vehicle, garage: Garage) {
  const ui = useUi();
  return async () => {
    const entered = await ui.prompt({
      title: "Update odometer",
      message: `Currently ${formatMileage(vehicle.mileage)}.`,
      label: `New reading (${distanceUnit()})`,
      initialValue: String(fromKm(vehicle.mileage) || ""),
      confirmLabel: "Save reading",
      maxLength: 9,
      validate: (value) => {
        const reading = Number(value.replace(/[,\s]/g, ""));
        if (!Number.isInteger(reading) || reading < 0) return `Enter a whole number of ${distanceName()}.`;
        if (reading < fromKm(vehicle.mileage)) return `The reading can't be lower than ${formatMileage(vehicle.mileage)}.`;
        return "";
      },
    });
    if (entered === null) return;
    const mileage = toKm(Number(entered.replace(/[,\s]/g, "")), vehicle.mileage);
    if (mileage === vehicle.mileage) return;
    if (await garage.save({ ...vehicle, mileage })) ui.toast(`Odometer updated to ${formatMileage(mileage)}.`);
  };
}
