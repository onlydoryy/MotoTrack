import type { CSSProperties } from "react";
import type { Vehicle } from "../../data/types";
import { vehicleTitle } from "../../data/types";
import { testName } from "../../data/insights";
import { expiryStatus } from "../../lib/dates";
import { formatMileage } from "../../lib/format";
import { usePreferences } from "../../lib/preferences";
import Icon from "../../components/Icon";
import Plate from "../../components/Plate";
import StatusChip from "../../components/StatusChip";
import VehiclePhoto from "../../components/VehiclePhoto";
import { routeHref } from "../../app/router";

type Props = { vehicle: Vehicle; onToggleFavorite: () => void; style?: CSSProperties };

// One vehicle in the garage grid: photo, name, plate, mileage and renewal status.
export default function VehicleCard({ vehicle, onToggleFavorite, style }: Props) {
  const { renewals } = usePreferences();
  const tax = expiryStatus(vehicle.taxExpiry);
  const test = testName(vehicle);
  const testStatus = expiryStatus(vehicle.testExpiry);
  const shared = (vehicle.members?.length ?? 0) > 1;

  return (
    <article className="vehicle-card" style={style}>
      <a className="vehicle-card-link" href={routeHref({ name: "vehicle", id: vehicle.id, tab: "overview" })}
        aria-label={`Open ${vehicleTitle(vehicle)}`} />
      <div className="vehicle-card-media">
        <VehiclePhoto vehicle={vehicle} />
        <span className={`type-tag type-${vehicle.type.toLowerCase()}`}>{vehicle.type}</span>
        {shared && <span className="shared-tag" title="Shared vehicle"><Icon name="users" size={14} /> Shared</span>}
        <button type="button" className={`favorite-button ${vehicle.favorite ? "is-on" : ""}`} onClick={onToggleFavorite}
          aria-pressed={Boolean(vehicle.favorite)} aria-label={vehicle.favorite ? "Remove from favourites" : "Add to favourites"}>
          <Icon name="star" filled={Boolean(vehicle.favorite)} />
        </button>
      </div>
      <div className="vehicle-card-body">
        <div className="vehicle-card-title">
          <h3>{vehicleTitle(vehicle)}</h3>
          <span className="muted">{vehicle.year || "—"}</span>
        </div>
        <div className="vehicle-card-meta">
          <Plate registration={vehicle.registration} size="sm" />
          <span className="mileage"><Icon name="gauge" size={15} />{formatMileage(vehicle.mileage)}</span>
        </div>
        {renewals && (
          <div className="vehicle-card-status">
            <StatusChip tone={tax.tone}>Tax · {tax.label}</StatusChip>
            {test && <StatusChip tone={testStatus.tone}>{test} · {testStatus.label}</StatusChip>}
          </div>
        )}
      </div>
    </article>
  );
}
