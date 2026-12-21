import { useState } from "react";
import type { FormEvent } from "react";
import type { FuelEntry, Vehicle } from "../../data/types";
import type { Garage } from "../../data/useGarage";
import { errorMessage } from "../../data/backend";
import Modal from "../../components/Modal";
import Icon from "../../components/Icon";
import { useUi } from "../../components/ui";
import { currencySymbol, formatCurrency, todayIso } from "../../lib/format";
import { distanceName, distanceUnit, fromKm, toKm } from "../../lib/units";
import type { FuelLog } from "./useFuelLog";

type Props = { vehicle: Vehicle; garage: Garage; log: FuelLog; entry?: FuelEntry; onClose: () => void };

// Accepts "1,72" as well as "1.72".
const parseNumber = (value: string) => Number(value.trim().replace(",", "."));

// Add or edit one fill-up. Enter any two of litres, price per litre and total; the third is worked out.
export default function FuelFormDialog({ vehicle, garage, log, entry, onClose }: Props) {
  const ui = useUi();
  const [date, setDate] = useState(entry?.date ?? todayIso());
  const [mileage, setMileage] = useState(entry ? String(fromKm(entry.mileage)) : "");
  const [litres, setLitres] = useState(entry ? String(entry.litres) : "");
  const [total, setTotal] = useState(entry?.cost ? String(entry.cost) : "");
  const [price, setPrice] = useState(entry && entry.litres ? (entry.cost / entry.litres).toFixed(3) : "");
  const [fullTank, setFullTank] = useState(entry?.fullTank ?? true);
  const [station, setStation] = useState(entry?.station ?? "");
  const [notes, setNotes] = useState(entry?.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Stations used before, offered as suggestions.
  const knownStations = [...new Set(log.entries.map((item) => item.station.trim()).filter(Boolean))];

  // Keep litres × price = total in step as the person types.
  function changeLitres(value: string) {
    setLitres(value);
    const amount = parseNumber(value);
    if (amount > 0 && parseNumber(price) > 0) setTotal((amount * parseNumber(price)).toFixed(2));
    else if (amount > 0 && parseNumber(total) > 0) setPrice((parseNumber(total) / amount).toFixed(3));
  }
  function changePrice(value: string) {
    setPrice(value);
    if (parseNumber(value) > 0 && parseNumber(litres) > 0) setTotal((parseNumber(litres) * parseNumber(value)).toFixed(2));
  }
  function changeTotal(value: string) {
    setTotal(value);
    if (parseNumber(value) > 0 && parseNumber(litres) > 0) setPrice((parseNumber(value) / parseNumber(litres)).toFixed(3));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const reading = toKm(Math.round(parseNumber(mileage)), entry?.mileage, vehicle.mileage);
    const amount = parseNumber(litres);
    const cost = total.trim() ? parseNumber(total) : 0;
    if (!mileage.trim() || !Number.isFinite(reading) || reading < 0) { setError(`Enter the odometer reading in ${distanceName()}.`); return; }
    if (!Number.isFinite(amount) || amount <= 0 || amount > 2000) { setError("Enter how many litres went in."); return; }
    if (!Number.isFinite(cost) || cost < 0) { setError("Enter the total paid as a number, e.g. 72.40."); return; }

    setSaving(true);
    try {
      await log.save({
        id: entry?.id ?? crypto.randomUUID(), vehicleId: vehicle.id, date: date || todayIso(), mileage: reading,
        litres: Math.round(amount * 100) / 100, cost: Math.round(cost * 100) / 100, fullTank, station: station.trim(), notes: notes.trim(),
      });
      // A newer reading moves the vehicle's odometer forward too.
      if (reading > vehicle.mileage) await garage.save({ ...vehicle, mileage: reading });
      ui.toast(entry ? "Fill-up updated." : "Fill-up logged.");
      onClose();
    } catch (caught) {
      setError(errorMessage(caught, "The fill-up couldn't be saved."));
      setSaving(false);
    }
  }

  return (
    <Modal size="md" eyebrow={entry ? "Edit fill-up" : "Fuel log"} title={entry ? "Edit fill-up" : "Log a fill-up"} onClose={onClose} locked={saving}>
      <form onSubmit={save} noValidate>
        <fieldset disabled={saving} className="plain-fieldset">
          <div className="form-grid">
            <label className="field">
              <span>Odometer ({distanceUnit()})</span>
              <input type="number" inputMode="numeric" min={0} value={mileage} onChange={(event) => setMileage(event.target.value)}
                placeholder={vehicle.mileage ? String(fromKm(vehicle.mileage)) : "e.g. 84250"} data-autofocus />
            </label>
            <label className="field">
              <span>Litres</span>
              <input type="text" inputMode="decimal" value={litres} onChange={(event) => changeLitres(event.target.value)} placeholder="e.g. 42.5" />
            </label>
            <label className="field">
              <span>Price per litre ({currencySymbol()})</span>
              <input type="text" inputMode="decimal" value={price} onChange={(event) => changePrice(event.target.value)} placeholder="e.g. 1.749" />
            </label>
            <label className="field">
              <span>Total paid ({currencySymbol()})</span>
              <input type="text" inputMode="decimal" value={total} onChange={(event) => changeTotal(event.target.value)} placeholder="0.00" />
            </label>
            <label className="field">
              <span>Date</span>
              <input type="date" value={date} max={todayIso()} onChange={(event) => setDate(event.target.value)} />
            </label>
            <label className="check-field">
              <input type="checkbox" checked={fullTank} onChange={(event) => setFullTank(event.target.checked)} />
              <span>Filled the tank to the top</span>
            </label>
            <label className="field">
              <span>Station</span>
              <input value={station} onChange={(event) => setStation(event.target.value)} list="known-stations" maxLength={120} placeholder="Where did you fill up?" />
              <datalist id="known-stations">{knownStations.map((name) => <option key={name} value={name} />)}</datalist>
            </label>
            <label className="field">
              <span>Notes</span>
              <input value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={1000} placeholder="Optional" />
            </label>
          </div>
          <p className="muted fuel-form-hint">
            <Icon name="info" size={15} />
            <span>
              Economy is measured between two full tanks; partial fills count towards the next full one.
              {parseNumber(litres) > 0 && parseNumber(total) > 0 && <> This fill works out at <strong>{formatCurrency(parseNumber(total) / parseNumber(litres))}/L</strong>.</>}
            </span>
          </p>

          {error && <p className="notice tone-bad" role="alert"><Icon name="alert" />{error}</p>}

          <div className="form-actions sticky-actions">
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary">
              {saving ? <span className="spinner" /> : <Icon name="check" />}
              {entry ? "Save changes" : "Save fill-up"}
            </button>
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
