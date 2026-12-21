import { useState } from "react";
import type { Vehicle } from "../../data/types";
import { vehicleTitle } from "../../data/types";
import type { Garage } from "../../data/useGarage";
import { useBackend } from "../../data/backend";
import Icon from "../../components/Icon";
import { vehicleTypeIcon } from "../../components/vehicleTypeIcon";
import Plate from "../../components/Plate";
import VehiclePhoto from "../../components/VehiclePhoto";
import { useUi } from "../../components/ui";
import { usePhotoPicker } from "./usePhotoPicker";
import { useMileageUpdate } from "./useMileageUpdate";
import ServiceFormDialog from "../service/ServiceFormDialog";
import { formatMileage } from "../../lib/format";
import VehicleActions from "./VehicleActions";

type Props = { vehicle: Vehicle; garage: Garage };

// Large header: photo, name, plate, who it's shared with, and the main actions.
export default function VehicleHero({ vehicle, garage }: Props) {
  const backend = useBackend();
  const ui = useUi();
  // A newly framed photo is previewed until it is saved or discarded.
  const [staged, setStaged] = useState("");
  const [logging, setLogging] = useState(false);
  const picker = usePhotoPicker(setStaged);
  const updateMileage = useMileageUpdate(vehicle, garage);
  const others = (vehicle.members ?? []).filter((member) => member.id !== backend.account.id);

  async function savePhoto() {
    if (await garage.save({ ...vehicle, image: staged, imagePath: undefined })) {
      setStaged("");
      ui.toast("Photo saved.");
    }
  }

  return (
    <section className="vehicle-hero card">
      <div className="vehicle-hero-media">
        <VehiclePhoto vehicle={vehicle} src={staged || undefined} />
        {staged ? (
          <div className="photo-staged-bar">
            <span>Preview — not saved yet</span>
            <button type="button" className="btn btn-sm" onClick={() => setStaged("")} disabled={garage.busy}>Discard</button>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => void savePhoto()} disabled={garage.busy}>Save photo</button>
          </div>
        ) : (
          <label className="btn btn-sm photo-change file-button">
            <Icon name="camera" size={16} />
            {vehicle.image ? "Change photo" : "Add photo"}
            <input type="file" accept="image/*" onChange={(event) => void picker.onFileChange(event)} />
          </label>
        )}
      </div>

      <div className="vehicle-hero-info">
        <div className="vehicle-hero-top">
          <span className={`type-tag type-${vehicle.type.toLowerCase()}`}>
            <Icon name={vehicleTypeIcon[vehicle.type]} size={14} /> {vehicle.type}
          </span>
          <button type="button" className={`favorite-button inline ${vehicle.favorite ? "is-on" : ""}`}
            aria-pressed={Boolean(vehicle.favorite)} aria-label={vehicle.favorite ? "Remove from favourites" : "Add to favourites"}
            onClick={() => void garage.save({ ...vehicle, favorite: !vehicle.favorite })}>
            <Icon name="star" filled={Boolean(vehicle.favorite)} />
          </button>
        </div>
        <h1>{vehicleTitle(vehicle)}</h1>
        <p className="muted vehicle-hero-sub">
          {[vehicle.year, vehicle.colour, vehicle.fuelType, vehicle.transmission].filter(Boolean).join(" · ") || "Add more details in the Details tab"}
        </p>
        <div className="vehicle-hero-plate">
          <Plate registration={vehicle.registration} size="lg" />
        </div>
        <div className="vehicle-hero-odometer">
          <Icon name="gauge" />
          <span><strong>{formatMileage(vehicle.mileage)}</strong> <small className="muted">on the odometer</small></span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void updateMileage()}>Update</button>
        </div>
        {others.length > 0 && (
          <p className="shared-with">
            <Icon name="users" size={16} />
            Shared with {others.map((member) => member.name).join(", ")}
          </p>
        )}
        <div className="vehicle-hero-actions">
          <button type="button" className="btn btn-primary" onClick={() => setLogging(true)}>
            <Icon name="wrench" /> Log service
          </button>
          <VehicleActions vehicle={vehicle} garage={garage} />
        </div>
      </div>
      {picker.dialog}
      {logging && <ServiceFormDialog vehicle={vehicle} garage={garage} onClose={() => setLogging(false)} />}
    </section>
  );
}
