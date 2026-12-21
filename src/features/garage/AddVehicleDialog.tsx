import { useState } from "react";
import type { FormEvent } from "react";
import Modal from "../../components/Modal";
import Icon from "../../components/Icon";
import Plate from "../../components/Plate";
import { errorMessage, isIrishPlate, normalisePlate, useBackend } from "../../data/backend";
import { blankVehicle } from "../../data/types";
import type { VehicleDetails } from "../../data/types";
import type { Garage } from "../../data/useGarage";
import VehicleFields from "../vehicle/VehicleFields";
import { cleanDetails, detailsOf } from "../vehicle/details";
import { usePhotoPicker } from "../vehicle/usePhotoPicker";
import "./garage.css";

type Props = { garage: Garage; onClose: () => void; onAdded: (id: string) => void };

// Two steps: look up a registration (or skip), then review the details and save.
export default function AddVehicleDialog({ garage, onClose, onAdded }: Props) {
  const backend = useBackend();
  const [step, setStep] = useState<"lookup" | "details">("lookup");
  const [plate, setPlate] = useState("");
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [foundDetails, setFoundDetails] = useState(false);
  const [draft, setDraft] = useState<VehicleDetails>(() => detailsOf(blankVehicle()));
  const [photo, setPhoto] = useState("");
  const [error, setError] = useState("");
  const picker = usePhotoPicker(setPhoto);

  async function lookUp(event: FormEvent) {
    event.preventDefault();
    setLookupError("");
    if (!isIrishPlate(plate)) {
      setLookupError("That doesn't look like an Irish registration. Try something like 08-C-12345.");
      return;
    }
    setLookupBusy(true);
    try {
      const found = await backend.lookUpRegistration(normalisePlate(plate));
      setDraft((current) => ({ ...current, ...found, registration: plate.trim().toUpperCase() }));
      setFoundDetails(true);
      setStep("details");
    } catch (err) {
      setLookupError(errorMessage(err, "We couldn't find that vehicle. You can enter its details yourself."));
    } finally {
      setLookupBusy(false);
    }
  }

  function enterManually() {
    setDraft((current) => ({ ...current, registration: current.registration || plate.trim().toUpperCase() }));
    setStep("details");
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const details = cleanDetails(draft);
    if (!details.make || !details.model) { setError("Add a make and model so you can recognise this vehicle."); return; }
    setError("");
    const vehicle = blankVehicle({ ...details, image: photo });
    if (await garage.save(vehicle)) onAdded(vehicle.id);
  }

  return (
    <>
      <Modal
        size="lg"
        eyebrow={step === "lookup" ? "Step 1 of 2" : "Step 2 of 2"}
        title={step === "lookup" ? "Add a vehicle" : "Check the details"}
        description={step === "lookup"
          ? "Start with the registration and we'll fill in what we can."
          : foundDetails ? "We found these details. Check them, then add mileage and renewal dates." : "Fill in what you know — you can always add more later."}
        onClose={onClose}
        locked={garage.busy}
      >
        {step === "lookup" ? (
          <form className="lookup-step" onSubmit={lookUp}>
            <div className="lookup-plate-preview" aria-hidden="true">
              <Plate registration={plate.trim().toUpperCase() || "000-D-00000"} size="lg" />
            </div>
            <label className="field">
              <span>Irish registration</span>
              <input className="lookup-input" value={plate} onChange={(event) => { setPlate(event.target.value.toUpperCase()); setLookupError(""); }}
                placeholder="e.g. 08-C-12345" autoComplete="off" data-autofocus spellCheck={false} />
            </label>
            {lookupError && <p className="notice tone-warning" role="alert"><Icon name="info" />{lookupError}</p>}
            <div className="form-actions">
              <button type="button" className="btn btn-ghost" onClick={enterManually}>Enter details manually</button>
              <button type="submit" className="btn btn-primary" disabled={lookupBusy || !plate.trim()}>
                {lookupBusy ? <span className="spinner" /> : <Icon name="search" />}
                {lookupBusy ? "Looking up…" : "Find vehicle"}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={save} noValidate>
            <fieldset disabled={garage.busy} className="plain-fieldset">
              <label className={`photo-drop ${photo ? "has-photo" : ""}`}>
                {photo ? <img src={photo} alt="Selected vehicle" /> : (
                  <span className="photo-drop-empty">
                    <Icon name="camera" size={26} />
                    <strong>Add a photo</strong>
                    <small className="muted">Optional · you can frame it next</small>
                  </span>
                )}
                {photo && <span className="photo-drop-change"><Icon name="camera" size={16} /> Change photo</span>}
                <input type="file" accept="image/*" onChange={(event) => void picker.onFileChange(event)} />
              </label>
              <VehicleFields draft={draft} onChange={(changes) => { setDraft((current) => ({ ...current, ...changes })); setError(""); }} showAll={foundDetails} />
              {error && <p className="notice tone-bad" role="alert"><Icon name="alert" />{error}</p>}
              <div className="form-actions sticky-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setStep("lookup")}>
                  <Icon name="arrowLeft" /> Back
                </button>
                <button type="submit" className="btn btn-primary">
                  {garage.busy ? <span className="spinner" /> : <Icon name="check" />}
                  {garage.busy ? "Adding…" : "Add to garage"}
                </button>
              </div>
            </fieldset>
          </form>
        )}
      </Modal>
      {picker.dialog}
    </>
  );
}
