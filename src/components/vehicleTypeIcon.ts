import type { IconName } from "./Icon";
import type { VehicleType } from "../data/types";

// The icon that represents each vehicle category.
export const vehicleTypeIcon: Record<VehicleType, IconName> = {
  Car: "car",
  Motorcycle: "bike",
  Commercial: "truck",
  Other: "vehicle",
};
