import { FunctionsHttpError } from "@supabase/supabase-js";
import { useState } from "react";
import type { FormEvent } from "react";
import { garageError, inviteVehicleMember, sharedWith } from "./lib/cloudGarage";
import type { VehicleMember } from "./lib/garageTypes";
import { supabase } from "./lib/supabase";
import type { VehicleOffer } from "./lib/useVehicleOffers";

type GarageVehicle = {
  id: string; make: string; model: string; registration: string; year: string; type: string; members?: VehicleMember[];
};
type Props = {
  accountId: string;
  vehicles: GarageVehicle[];
  offers: VehicleOffer[];
  acceptingOffer: string | null;
  offerError: string;
  onAcceptOffer: (offer: VehicleOffer) => void;
  onDeclineOffer: (offer: VehicleOffer) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
};

function ShareAccessForm({ vehicleId, onCancel }: { vehicleId: string; onCancel: () => void }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || result) return;
    const email = String(new FormData(event.currentTarget).get("member") ?? "").trim();
    setError("");
    setBusy(true);
    try {
      const status = await inviteVehicleMember(vehicleId, email);
      setResult(status === "member" ? `${email} already shares this vehicle.`
        : status === "pending" ? `${email} has already been invited.`
        : `Invitation sent to ${email}. They can accept it in Manage Garage.`);
    } catch (err) {
      setError(garageError(err));
    } finally {
      setBusy(false);
    }
  }

  return <form className="share-vehicle-form" onSubmit={invite}>
    <p>The person you invite gets access to this same vehicle. You both see and edit the same details, service history and documents, and either of you can invite others.</p>
    <fieldset disabled={busy || Boolean(result)}>
      <label className="share-recipient">
        Their MotoTrack email
        <input name="member" type="email" autoComplete="off" maxLength={254} required />
      </label>
      <small>To give a buyer their own separate record instead, use Send a copy.</small>
    </fieldset>
    {error && <p className="auth-feedback auth-error" role="alert">{error}</p>}
    {result && <p className="auth-feedback auth-success" role="status">{result}</p>}
    <div className="row-actions">
      {!result && <button type="submit" disabled={busy}>{busy ? "Inviting…" : "Invite"}</button>}
      <button type="button" onClick={onCancel} disabled={busy}>{result ? "Done" : "Cancel"}</button>
    </div>
  </form>;
}

function ShareVehicleForm({ vehicleId, onCancel }: { vehicleId: string; onCancel: () => void }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  const [error, setError] = useState("");

  async function sendCopy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || result || !supabase) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get("recipient") ?? "").trim();

    setError("");
    setBusy(true);
    try {
      const response = await supabase.functions.invoke<{ alreadyShared: boolean }>("share-vehicle", {
        body: {
          vehicleId, email,
          includeReceipts: form.has("receipts"),
          includeDocuments: form.has("documents"),
        },
      });
      if (response.error) throw response.error;
      setResult(response.data?.alreadyShared
        ? `A copy was already sent to ${email}.`
        : `Copy sent to ${email}. They can accept it in Manage Garage.`);
    } catch (err) {
      let message = "The copy could not be sent. Try again.";
      if (err instanceof FunctionsHttpError) {
        const body = await err.context.json().catch(() => null);
        if (typeof body?.error === "string") message = body.error;
      }
      setError(message);
    } finally {
      setBusy(false);
    }
  }

  return <form className="share-vehicle-form" onSubmit={sendCopy}>
    <p>When the buyer accepts, they get their own copy of the vehicle details, photo and service history. Your copy stays in your garage.</p>
    <fieldset disabled={busy || Boolean(result)}>
      <label className="share-recipient">
        Buyer’s MotoTrack email
        <input name="recipient" type="email" autoComplete="off" maxLength={254} required />
      </label>
      <label><input name="receipts" type="checkbox" defaultChecked /> Include service receipt photos</label>
      <label><input name="documents" type="checkbox" defaultChecked /> Include vehicle documents and folders</label>
      <small>Review any personal details in the vehicle notes, receipts and documents before sending.</small>
    </fieldset>
    {error && <p className="auth-feedback auth-error" role="alert">{error}</p>}
    {result && <p className="auth-feedback auth-success" role="status">{result}</p>}
    <div className="row-actions">
      {!result && <button type="submit" disabled={busy}>{busy ? "Sending copy…" : "Send copy"}</button>}
      <button type="button" onClick={onCancel} disabled={busy}>{result ? "Done" : "Cancel"}</button>
    </div>
  </form>;
}

export default function ManageGarage({ accountId, vehicles, offers, acceptingOffer, offerError, onAcceptOffer, onDeclineOffer, onEdit, onDelete }: Props) {
  const [expanded, setExpanded] = useState("");
  const [sharing, setSharing] = useState<"" | "access" | "copy">("");
  const toggle = (mode: "access" | "copy") => setSharing(sharing === mode ? "" : mode);
  return <>
    <h1>Manage garage</h1>
    {offerError && <p className="auth-feedback auth-error" role="alert">{offerError}</p>}
    {offers.length > 0 && <section className="vehicle-share-offers" aria-labelledby="vehicle-offers-heading">
      <h2 id="vehicle-offers-heading">Add vehicle?</h2>
      <div className="account-list">
        {offers.map((offer) => <article className="account-row vehicle-share-offer" key={`${offer.kind}-${offer.id}`}>
          <h3>{[offer.make, offer.model].filter(Boolean).join(" ") || (offer.kind === "copy" ? "Vehicle copy" : "Shared vehicle")}</h3>
          <p>{offer.kind === "invite"
            ? `${offer.sender_name} invited you to share this vehicle. You will both see and edit the same record.`
            : `${offer.sender_name} sent you a copy of this vehicle. It becomes your own separate record.`}</p>
          <dl>
            <div><dt>Colour</dt><dd>{offer.colour || "Unrecorded"}</dd></div>
            <div><dt>Registration</dt><dd>{offer.registration || "Unrecorded"}</dd></div>
            <div><dt>Sent by</dt><dd>{offer.sender_name}</dd></div>
          </dl>
          <div className="row-actions">
            <button type="button" className="button button-primary" disabled={acceptingOffer !== null}
              onClick={() => onAcceptOffer(offer)}>
              {acceptingOffer === offer.id ? "Adding vehicle…" : offer.kind === "invite" ? "Join vehicle" : "Add vehicle"}
            </button>
            {offer.kind === "invite" && <button type="button" disabled={acceptingOffer !== null}
              onClick={() => onDeclineOffer(offer)}>Decline</button>}
          </div>
        </article>)}
      </div>
    </section>}
    {!vehicles.length && <p>Your garage is empty. Add a vehicle from My Garage.</p>}
    <div className="account-list">{vehicles.map(vehicle => {
      const title = [vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(" ") || vehicle.type;
      const open = expanded === vehicle.id;
      const others = sharedWith(vehicle.members, accountId);
      return <section className="account-row" key={vehicle.id}>
        <button className="vehicle-disclosure" type="button" aria-expanded={open} onClick={() => {
          setExpanded(open ? "" : vehicle.id);
          setSharing("");
        }}><span><strong>{title}</strong><small>{[vehicle.registration, vehicle.type, others && `Shared with ${others}`].filter(Boolean).join(" · ")}</small></span><span aria-hidden="true">{open ? "−" : "+"}</span></button>
        {open && <div className="row-actions">
          <button type="button" onClick={() => onEdit(vehicle.id)}>Edit</button>
          <button type="button" aria-expanded={sharing === "access"} onClick={() => toggle("access")}>Share access</button>
          <button type="button" aria-expanded={sharing === "copy"} onClick={() => toggle("copy")}>Send a copy</button>
          <button type="button" className="danger" onClick={() => onDelete(vehicle.id)}>{others ? "Remove from my garage" : "Delete"}</button>
          {sharing === "access" && <ShareAccessForm vehicleId={vehicle.id} onCancel={() => setSharing("")} />}
          {sharing === "copy" && <ShareVehicleForm vehicleId={vehicle.id} onCancel={() => setSharing("")} />}
        </div>}
      </section>;
    })}</div>
  </>;
}
