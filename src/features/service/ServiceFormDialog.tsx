import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { recordItems } from "../../data/types";
import type { ReceiptAttachment, ServiceKind, ServiceRecord, Vehicle } from "../../data/types";
import type { Garage } from "../../data/useGarage";
import Modal from "../../components/Modal";
import Icon from "../../components/Icon";
import { useUi } from "../../components/ui";
import { checkFile, compressImage } from "../../lib/images";
import { currencySymbol, formatMileage, todayIso } from "../../lib/format";
import { distanceUnit, fromKm, toKm } from "../../lib/units";
import MaintenancePicker from "./MaintenancePicker";

type Props = { vehicle: Vehicle; garage: Garage; record?: ServiceRecord; onClose: () => void };

// Add or edit one service or repair, with optional receipt photos.
export default function ServiceFormDialog({ vehicle, garage, record, onClose }: Props) {
  const ui = useUi();
  const [kind, setKind] = useState<ServiceKind>(record?.kind ?? "Service");
  const [items, setItems] = useState<string[]>(record && record.kind !== "Repair" ? recordItems(record) : []);
  const [description, setDescription] = useState(record?.kind === "Repair" ? record.description : "");
  const [date, setDate] = useState(record?.date ?? todayIso());
  const [mileage, setMileage] = useState(String(record ? fromKm(record.mileage) : fromKm(vehicle.mileage) || ""));
  const [cost, setCost] = useState(record?.cost ? String(record.cost) : "");
  const [workshop, setWorkshop] = useState(record?.garage ?? "");
  const [notes, setNotes] = useState(record?.notes ?? "");
  const [receipts, setReceipts] = useState<ReceiptAttachment[]>(record?.receipts ?? []);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");

  // Garages used before, offered as suggestions.
  const knownGarages = [...new Set(vehicle.serviceRecords.map((entry) => entry.garage?.trim()).filter(Boolean))] as string[];

  async function addReceipts(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    const problems = files.map((file) => checkFile(file, ["image/*"], 20 * 1024 * 1024, "a photo")).filter(Boolean);
    if (problems.length) ui.toast(problems[0], "bad");
    const accepted = files.filter((file) => !checkFile(file, ["image/*"], 20 * 1024 * 1024, ""));
    if (!accepted.length) return;
    setProcessing(true);
    try {
      // Receipts are resized to save space; they stay perfectly readable.
      const added = await Promise.all(accepted.map(async (file) => ({
        id: crypto.randomUUID(), name: file.name, image: await compressImage(file, 1600, 0.75),
      })));
      setReceipts((current) => [...current, ...added]);
    } catch {
      ui.toast("A receipt photo couldn't be processed.", "bad");
    } finally {
      setProcessing(false);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const work = kind === "Service" ? items : [description.trim()].filter(Boolean);
    if (!work.length) {
      setError(kind === "Service" ? "Choose at least one job, or add your own." : "Describe what was repaired.");
      return;
    }
    const reading = mileage.trim() === "" ? vehicle.mileage : toKm(Math.round(Number(mileage)), record?.mileage, vehicle.mileage);
    if (!Number.isFinite(reading) || reading < 0) { setError("Enter the mileage as a whole number."); return; }
    const amount = cost.trim() === "" ? 0 : Number(cost.replace(",", "."));
    if (!Number.isFinite(amount) || amount < 0) { setError("Enter the cost as a number, e.g. 149.99."); return; }

    const saved: ServiceRecord = {
      id: record?.id ?? crypto.randomUUID(),
      date: date || todayIso(),
      description: work.join(", "),
      mileage: reading,
      cost: Math.round(amount * 100) / 100,
      kind,
      items: work,
      trackedItems: kind === "Service" ? work : [],
      garage: workshop.trim(),
      notes: notes.trim(),
      receipts,
    };
    const serviceRecords = record
      ? vehicle.serviceRecords.map((entry) => entry.id === record.id ? saved : entry)
      : [saved, ...vehicle.serviceRecords];
    // A newer reading also moves the odometer forward; older records never move it back.
    const ok = await garage.save({ ...vehicle, mileage: Math.max(vehicle.mileage, reading), serviceRecords });
    if (ok) {
      ui.toast(record ? "Record updated." : `${kind} logged.`);
      onClose();
    }
  }

  return (
    <Modal size="lg" eyebrow={record ? "Edit record" : "New record"} title={record ? `Edit ${kind.toLowerCase()}` : "Log service or repair"}
      onClose={onClose} locked={garage.busy}>
      <form onSubmit={save} noValidate>
        <fieldset disabled={garage.busy} className="plain-fieldset">
          <div className="kind-switch" role="radiogroup" aria-label="Record type">
            {(["Service", "Repair"] as const).map((option) => (
              <button key={option} type="button" role="radio" aria-checked={kind === option} className={kind === option ? "is-active" : ""}
                onClick={() => { setKind(option); setError(""); }}>
                <span className="kind-icon"><Icon name={option === "Service" ? "cog" : "wrench"} size={20} /></span>
                <strong>{option}</strong>
                <small>{option === "Service" ? "Routine maintenance" : "Fix a fault or replace a part"}</small>
              </button>
            ))}
          </div>

          <div className="form-section">
            {kind === "Service" ? (
              <>
                <span className="field-label">What was done?</span>
                <MaintenancePicker type={vehicle.type} selected={items} onChange={(next) => { setItems(next); setError(""); }} />
              </>
            ) : (
              <label className="field">
                <span>What was repaired?</span>
                <input value={description} onChange={(event) => { setDescription(event.target.value); setError(""); }}
                  placeholder="e.g. Replaced alternator" maxLength={200} data-autofocus />
              </label>
            )}
          </div>

          <div className="form-grid form-section">
            <label className="field">
              <span>Date</span>
              <input type="date" value={date} max={todayIso()} onChange={(event) => setDate(event.target.value)} />
            </label>
            <label className="field">
              <span>Mileage ({distanceUnit()})</span>
              <input type="number" inputMode="numeric" min={0} value={mileage} onChange={(event) => setMileage(event.target.value)}
                placeholder={String(fromKm(vehicle.mileage))} />
              <small>Odometer now: {formatMileage(vehicle.mileage)}</small>
            </label>
            <label className="field">
              <span>Cost ({currencySymbol()})</span>
              <input type="text" inputMode="decimal" value={cost} onChange={(event) => setCost(event.target.value)} placeholder="0.00" />
            </label>
            <label className="field">
              <span>Garage or mechanic</span>
              <input value={workshop} onChange={(event) => setWorkshop(event.target.value)} list="known-garages" placeholder="Who did the work?" maxLength={120} />
              <datalist id="known-garages">{knownGarages.map((name) => <option key={name} value={name} />)}</datalist>
            </label>
            <label className="field wide">
              <span>Notes</span>
              <textarea value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={2000}
                placeholder="Parts used, invoice number, anything to remember…" />
            </label>
          </div>

          <div className="form-section">
            <span className="field-label">Receipts</span>
            <div className="receipt-strip">
              {receipts.map((receipt) => (
                <figure key={receipt.id} className="receipt-thumb">
                  <img src={receipt.image} alt={receipt.name} />
                  <button type="button" className="receipt-remove" aria-label={`Remove ${receipt.name}`}
                    onClick={() => setReceipts((current) => current.filter((item) => item.id !== receipt.id))}>
                    <Icon name="close" size={14} />
                  </button>
                </figure>
              ))}
              <label className="receipt-add file-button">
                {processing ? <span className="spinner" /> : <Icon name="camera" size={22} />}
                <small>{processing ? "Processing…" : "Add photos"}</small>
                <input type="file" accept="image/*" multiple onChange={(event) => void addReceipts(event)} disabled={processing} />
              </label>
            </div>
          </div>

          {error && <p className="notice tone-bad" role="alert"><Icon name="alert" />{error}</p>}
          <div className="form-actions sticky-actions">
            <button type="button" className="btn" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={processing}>
              {garage.busy ? <span className="spinner" /> : <Icon name="check" />}
              {record ? "Save changes" : `Save ${kind.toLowerCase()}`}
            </button>
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
