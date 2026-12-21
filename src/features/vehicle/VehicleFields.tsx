import { useState } from "react";
import type { VehicleDetails, VehicleType } from "../../data/types";
import { vehicleTypes } from "../../data/types";
import { testName } from "../../data/insights";
import { distanceUnit, fromKm, toKm } from "../../lib/units";
import Icon from "../../components/Icon";

type Props = {
  draft: VehicleDetails;
  onChange: (changes: Partial<VehicleDetails>) => void;
  // Opens the "more details" section straight away (e.g. after a registration lookup).
  showAll?: boolean;
};

type TextField = { key: keyof VehicleDetails; label: string; placeholder?: string; numeric?: boolean; mono?: boolean };

const essentials: TextField[] = [
  { key: "make", label: "Make", placeholder: "e.g. Toyota" },
  { key: "model", label: "Model", placeholder: "e.g. Corolla 1.8 Hybrid" },
  { key: "year", label: "Year", placeholder: "e.g. 2019", numeric: true },
  { key: "registration", label: "Registration", placeholder: "e.g. 191-D-12345" },
  { key: "colour", label: "Colour", placeholder: "e.g. Silver" },
];

const extras: TextField[] = [
  { key: "fuelType", label: "Fuel type", placeholder: "e.g. Petrol" },
  { key: "transmission", label: "Transmission", placeholder: "e.g. Manual" },
  { key: "engineSizeCc", label: "Engine size (cc)", numeric: true },
  { key: "bodyStyle", label: "Body style", placeholder: "e.g. Hatchback" },
  { key: "numberOfDoors", label: "Doors", numeric: true },
  { key: "numberOfSeats", label: "Seats", numeric: true },
  { key: "vin", label: "VIN / chassis number", mono: true },
  { key: "engineNumber", label: "Engine number", mono: true },
  { key: "registrationCounty", label: "County of registration" },
];

const typeLabels: Record<VehicleType, string> = { Car: "Car", Motorcycle: "Motorcycle", Commercial: "Van / commercial", Other: "Other" };

// The shared vehicle form used by Add vehicle and Edit details.
export default function VehicleFields({ draft, onChange, showAll = false }: Props) {
  const [more, setMore] = useState(showAll || extras.some((field) => draft[field.key]));
  const test = testName(draft);

  const text = (field: TextField, required = false) => (
    <label className="field" key={field.key}>
      <span>{field.label}{required && <span className="required" aria-hidden="true"> *</span>}</span>
      <input
        value={String(draft[field.key] ?? "")}
        onChange={(event) => onChange({ [field.key]: field.key === "registration" ? event.target.value.toUpperCase() : event.target.value })}
        placeholder={field.placeholder}
        inputMode={field.numeric ? "numeric" : undefined}
        className={field.mono ? "mono" : undefined}
        required={required}
        maxLength={field.key === "notes" ? 2000 : 80}
      />
    </label>
  );

  return (
    <div className="vehicle-fields">
      <fieldset className="form-section">
        <legend>Vehicle type</legend>
        <div className="segmented type-picker">
          {vehicleTypes.map((type) => (
            <button key={type} type="button" aria-pressed={draft.type === type} onClick={() => onChange({ type })}>
              {typeLabels[type]}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="form-section">
        <legend>Basics</legend>
        <div className="form-grid">
          {essentials.map((field) => text(field, field.key === "make" || field.key === "model"))}
          <label className="field">
            <span>Odometer ({distanceUnit()})</span>
            <input type="number" min={0} step={1} inputMode="numeric" value={fromKm(draft.mileage) || ""} placeholder="0"
              onChange={(event) => onChange({ mileage: toKm(Math.max(0, Math.round(Number(event.target.value) || 0))) })} />
          </label>
        </div>
      </fieldset>

      <fieldset className="form-section">
        <legend>Renewals</legend>
        <div className="form-grid">
          <label className="field">
            <span>Motor tax expiry</span>
            <input type="date" value={draft.taxExpiry} onChange={(event) => onChange({ taxExpiry: event.target.value })} />
          </label>
          {test && (
            <label className="field">
              <span>{test} expiry</span>
              <input type="date" value={draft.testExpiry} onChange={(event) => onChange({ testExpiry: event.target.value })} />
            </label>
          )}
        </div>
      </fieldset>

      <fieldset className="form-section">
        <button type="button" className="disclosure" aria-expanded={more} onClick={() => setMore(!more)}>
          <Icon name="chevronRight" className="disclosure-icon" />
          More details
          <small className="muted">Fuel, engine, VIN and more</small>
        </button>
        {more && (
          <div className="form-grid animate-in">
            {extras.map((field) => text(field))}
            <label className="field">
              <span>Date of manufacture</span>
              <input type="date" value={draft.manufactureDate} onChange={(event) => onChange({ manufactureDate: event.target.value })} />
            </label>
            <label className="field check-field">
              <input type="checkbox" checked={draft.imported} onChange={(event) => onChange({ imported: event.target.checked })} />
              <span>Imported vehicle</span>
            </label>
            <label className="field wide">
              <span>Notes</span>
              <textarea value={draft.notes} maxLength={2000} onChange={(event) => onChange({ notes: event.target.value })}
                placeholder="Anything worth remembering — tyre sizes, quirks, where the spare key is…" />
            </label>
          </div>
        )}
      </fieldset>
    </div>
  );
}
