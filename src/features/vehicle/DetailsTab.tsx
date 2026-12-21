import { useState } from "react";
import type { FormEvent } from "react";
import type { Vehicle, VehicleDetails } from "../../data/types";
import type { Garage } from "../../data/useGarage";
import { testName } from "../../data/insights";
import { formatDate, formatMileage } from "../../lib/format";
import { fromKm, toKm } from "../../lib/units";
import Icon from "../../components/Icon";
import { useUi } from "../../components/ui";
import VehicleFields from "./VehicleFields";
import { cleanDetails, detailsOf } from "./details";

// Every recorded detail, read-only until Edit is pressed.
export default function DetailsTab({ vehicle, garage }: { vehicle: Vehicle; garage: Garage }) {
  const ui = useUi();
  const [draft, setDraft] = useState<VehicleDetails | null>(null);
  const [error, setError] = useState("");
  const test = testName(vehicle);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!draft) return;
    const details = cleanDetails(draft);
    // Retyping the same reading in miles keeps the exact stored value.
    details.mileage = toKm(fromKm(details.mileage), vehicle.mileage, details.mileage);
    if (!details.make || !details.model) { setError("Make and model can't be empty."); return; }
    if (details.mileage < vehicle.mileage && !await ui.confirm({
      title: "Lower the odometer reading?",
      message: `You entered ${formatMileage(details.mileage)}, which is less than the ${formatMileage(vehicle.mileage)} recorded. Only do this to correct a mistake.`,
      confirmLabel: "Save anyway",
    })) return;
    if (await garage.save({ ...vehicle, ...details })) {
      setDraft(null);
      ui.toast("Details saved.");
    }
  }

  if (draft) {
    return (
      <form className="card card-pad details-form" onSubmit={save} noValidate>
        <header className="section-header">
          <h2>Edit details</h2>
        </header>
        <fieldset disabled={garage.busy} className="plain-fieldset">
          <VehicleFields draft={draft} onChange={(changes) => { setDraft({ ...draft, ...changes }); setError(""); }} showAll />
          {error && <p className="notice tone-bad" role="alert"><Icon name="alert" />{error}</p>}
          <div className="form-actions sticky-actions">
            <span className="hint">Changes are saved for everyone who shares this vehicle.</span>
            <button type="button" className="btn" onClick={() => { setDraft(null); setError(""); }}>Cancel</button>
            <button type="submit" className="btn btn-primary">
              {garage.busy ? <span className="spinner" /> : <Icon name="check" />} Save changes
            </button>
          </div>
        </fieldset>
      </form>
    );
  }

  const rows: [string, string, boolean?][] = [
    ["Make", vehicle.make], ["Model", vehicle.model], ["Type", vehicle.type], ["Year", vehicle.year],
    ["Registration", vehicle.registration], ["Colour", vehicle.colour], ["Odometer", formatMileage(vehicle.mileage)],
    ["Motor tax expiry", formatDate(vehicle.taxExpiry)],
    ...(test ? [[`${test} expiry`, formatDate(vehicle.testExpiry)] as [string, string]] : []),
    ["Fuel type", vehicle.fuelType], ["Transmission", vehicle.transmission],
    ["Engine size", vehicle.engineSizeCc ? `${vehicle.engineSizeCc} cc` : ""], ["Body style", vehicle.bodyStyle],
    ["Doors", vehicle.numberOfDoors], ["Seats", vehicle.numberOfSeats], ["VIN / chassis", vehicle.vin, true],
    ["Engine number", vehicle.engineNumber, true], ["County of registration", vehicle.registrationCounty],
    ["Date of manufacture", formatDate(vehicle.manufactureDate)], ["Imported", vehicle.imported ? "Yes" : "No"],
  ];

  return (
    <section className="card card-pad">
      <header className="section-header">
        <h2>Vehicle details</h2>
        <button type="button" className="btn" onClick={() => setDraft(detailsOf(vehicle))}>
          <Icon name="pencil" /> Edit details
        </button>
      </header>
      <dl className="detail-grid">
        {rows.map(([label, value, mono]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={`${mono ? "mono" : ""} ${value ? "" : "is-empty"}`}>{value || "Not recorded"}</dd>
          </div>
        ))}
        <div className="wide">
          <dt>Notes</dt>
          <dd className={vehicle.notes ? "pre-wrap" : "is-empty"}>{vehicle.notes || "No notes yet"}</dd>
        </div>
      </dl>
    </section>
  );
}
