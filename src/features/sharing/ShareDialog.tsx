import { useState } from "react";
import type { FormEvent } from "react";
import type { Vehicle } from "../../data/types";
import { vehicleTitle } from "../../data/types";
import { errorMessage, useBackend } from "../../data/backend";
import Modal from "../../components/Modal";
import Icon from "../../components/Icon";

type Props = { vehicle: Vehicle; mode: "access" | "copy"; onClose: () => void };

// Invite someone to share a vehicle, or send a buyer an independent copy.
export default function ShareDialog({ vehicle, mode, onClose }: Props) {
  const backend = useBackend();
  const [email, setEmail] = useState("");
  const [receipts, setReceipts] = useState(true);
  const [documents, setDocuments] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const access = mode === "access";

  async function submit(event: FormEvent) {
    event.preventDefault();
    const address = email.trim();
    setError("");
    setBusy(true);
    try {
      if (access) {
        const status = await backend.inviteMember(vehicle.id, address);
        setDone(status === "member" ? `${address} already shares this vehicle.`
          : status === "pending" ? `${address} has already been invited.`
          : `Invitation sent. ${address} can accept it under Sharing & invites.`);
      } else {
        const result = await backend.sendCopy({ vehicleId: vehicle.id, email: address, includeReceipts: receipts, includeDocuments: documents });
        setDone(result.alreadyShared ? `A copy was already sent to ${address}.` : `Copy sent. ${address} can add it under Sharing & invites.`);
      }
    } catch (err) {
      setError(errorMessage(err, access ? "The invitation couldn't be sent." : "The copy couldn't be sent."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal size="sm" eyebrow={vehicleTitle(vehicle)} title={access ? "Share access" : "Send a copy"} onClose={onClose} locked={busy}
      description={access
        ? "They'll see and edit the same vehicle, service history and documents — with the same rights as you."
        : "They get their own copy of the details and history. Your record isn't affected."}>
      {done ? (
        <div className="share-done animate-in">
          <span className="share-done-icon"><Icon name="check" size={26} /></span>
          <p>{done}</p>
          <div className="form-actions"><button type="button" className="btn btn-primary" onClick={onClose} data-autofocus>Done</button></div>
        </div>
      ) : (
        <form onSubmit={submit}>
          <fieldset disabled={busy} className="plain-fieldset">
            <label className="field">
              <span>Their MotoTrack email</span>
              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254}
                autoComplete="off" placeholder="name@example.com" data-autofocus />
            </label>
            {!access && (
              <div className="check-list">
                <label><input type="checkbox" checked={receipts} onChange={(event) => setReceipts(event.target.checked)} /> Include receipt photos</label>
                <label><input type="checkbox" checked={documents} onChange={(event) => setDocuments(event.target.checked)} /> Include documents and folders</label>
                <small className="muted">Check notes, receipts and documents for personal details before sending.</small>
              </div>
            )}
            {error && <p className="notice tone-bad" role="alert"><Icon name="alert" />{error}</p>}
            <div className="form-actions">
              <button type="button" className="btn" onClick={onClose}>Cancel</button>
              <button type="submit" className="btn btn-primary">
                {busy ? <span className="spinner" /> : <Icon name={access ? "mail" : "copy"} />}
                {access ? "Send invitation" : "Send copy"}
              </button>
            </div>
          </fieldset>
        </form>
      )}
    </Modal>
  );
}
