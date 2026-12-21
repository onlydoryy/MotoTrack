import { useState } from "react";
import type { Vehicle } from "../data/types";
import { vehicleTitle } from "../data/types";
import VehicleIllustration from "./VehicleIllustration";

// A vehicle's photo that fades in once loaded, or its illustration when there is no photo.
export default function VehiclePhoto({ vehicle, src }: { vehicle: Pick<Vehicle, "type" | "make" | "model" | "image">; src?: string }) {
  const image = src ?? vehicle.image;
  const [loaded, setLoaded] = useState("");
  const [failed, setFailed] = useState("");
  if (!image || failed === image) {
    return <div className="vehicle-photo is-illustration"><VehicleIllustration type={vehicle.type} /></div>;
  }
  return (
    <div className={`vehicle-photo ${loaded === image ? "is-loaded" : ""}`}>
      <img src={image} alt={vehicleTitle(vehicle)} loading="lazy" decoding="async"
        onLoad={() => setLoaded(image)} onError={() => setFailed(image)} />
    </div>
  );
}
