import type { Vehicle } from "../../data/types";
import type { Garage } from "../../data/useGarage";
import { useUi } from "../../components/ui";
import { formatMileage, formatNumber } from "../../lib/format";

// Asks for a new odometer reading and saves it. Readings can't go backwards.
export function useMileageUpdate(vehicle: Vehicle, garage: Garage) {
  const ui = useUi();
  return async () => {
    const entered = await ui.prompt({
      title: "Update odometer",
      message: `Currently ${formatMileage(vehicle.mileage)}.`,
      label: "New reading (km)",
      initialValue: String(vehicle.mileage || ""),
      confirmLabel: "Save reading",
      maxLength: 9,
      validate: (value) => {
        const reading = Number(value.replace(/[,\s]/g, ""));
        if (!Number.isInteger(reading) || reading < 0) return "Enter a whole number of kilometres.";
        if (reading < vehicle.mileage) return `The reading can't be lower than ${formatNumber(vehicle.mileage)} km.`;
        return "";
      },
    });
    if (entered === null) return;
    const mileage = Number(entered.replace(/[,\s]/g, ""));
    if (mileage === vehicle.mileage) return;
    if (await garage.save({ ...vehicle, mileage })) ui.toast(`Odometer updated to ${formatMileage(mileage)}.`);
  };
}
