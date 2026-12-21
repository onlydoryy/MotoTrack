import { useState } from "react";
import type { Garage } from "../../data/useGarage";
import type { useVehicleOffers } from "../../data/useVehicleOffers";
import { errorMessage, useBackend } from "../../data/backend";
import type { Vehicle, VehicleOffer } from "../../data/types";
import { vehicleTitle } from "../../data/types";
import Icon from "../../components/Icon";
import { vehicleTypeIcon } from "../../components/vehicleTypeIcon";
import EmptyState from "../../components/EmptyState";
import Plate from "../../components/Plate";
import { useUi } from "../../components/ui";
import ShareDialog from "./ShareDialog";
import "./sharing.css";

type Props = { garage: Garage; offers: ReturnType<typeof useVehicleOffers> };

// Invitations waiting for a reply, plus sharing controls for each vehicle.
export default function SharingPage({ garage, offers }: Props) {
  const backend = useBackend();
  const ui = useUi();
  const [sharing, setSharing] = useState<{ vehicle: Vehicle; mode: "access" | "copy" } | null>(null);

  async function respond(offer: VehicleOffer, accept: boolean) {
    try {
      await offers.respond(offer, accept);
      if (accept) {
        garage.reload();
        ui.toast(offer.kind === "invite" ? "You now share this vehicle." : "Vehicle added to your garage.");
      } else {
        ui.toast("Invitation declined.", "info");
      }
    } catch (err) {
      ui.toast(errorMessage(err, accept ? "Couldn't add this vehicle. Try again." : "Couldn't decline. Try again."), "bad");
    }
  }

  return (
    <div className="page sharing-page">
      <header className="page-header animate-in">
        <div>
          <span className="eyebrow">Sharing</span>
          <h1>Sharing &amp; invites</h1>
          <p className="muted">Share a vehicle with your household, or send an independent copy to a buyer.</p>
        </div>
      </header>

      {backend.kind === "demo" && (
        <p className="notice tone-info"><Icon name="info" />Sharing works between real MotoTrack accounts, so it's switched off in the demo.</p>
      )}

      {offers.offers.length > 0 && (
        <section className="sharing-section">
          <h2>Waiting for you</h2>
          <div className="offer-list stagger">
            {offers.offers.map((offer) => (
              <article key={`${offer.kind}-${offer.id}`} className="offer card card-pad">
                <span className={`offer-icon ${offer.kind}`}><Icon name={offer.kind === "invite" ? "users" : "copy"} /></span>
                <div className="offer-body">
                  <strong>{[offer.make, offer.model].filter(Boolean).join(" ") || "A vehicle"}</strong>
                  <p className="muted">
                    {offer.kind === "invite"
                      ? `${offer.sender_name} invited you to share this vehicle. You'll both see and edit the same records.`
                      : `${offer.sender_name} sent you a copy. It becomes your own separate record.`}
                  </p>
                  <div className="offer-meta">
                    {offer.registration && <Plate registration={offer.registration} size="sm" />}
                    {offer.colour && <span className="chip">{offer.colour}</span>}
                  </div>
                </div>
                <div className="offer-actions">
                  <button type="button" className="btn" disabled={offers.responding !== null} onClick={() => void respond(offer, false)}>
                    Decline
                  </button>
                  <button type="button" className="btn btn-primary" disabled={offers.responding !== null} onClick={() => void respond(offer, true)}>
                    {offers.responding === offer.id ? <span className="spinner" /> : <Icon name="check" />}
                    {offer.kind === "invite" ? "Join" : "Add to garage"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="sharing-section">
        <h2>Your vehicles</h2>
        {garage.vehicles.length ? (
          <div className="share-list">
            {garage.vehicles.map((vehicle) => {
              const others = (vehicle.members ?? []).filter((member) => member.id !== backend.account.id);
              return (
                <article key={vehicle.id} className="share-row card">
                  <span className={`share-type type-${vehicle.type.toLowerCase()}`}><Icon name={vehicleTypeIcon[vehicle.type]} /></span>
                  <div className="share-info">
                    <strong>{vehicleTitle(vehicle)}</strong>
                    <small className="muted">
                      {others.length ? <><Icon name="users" size={13} /> Shared with {others.map((member) => member.name).join(", ")}</> : "Only you"}
                    </small>
                  </div>
                  <div className="share-actions">
                    <button type="button" className="btn btn-sm" onClick={() => setSharing({ vehicle, mode: "access" })}>
                      <Icon name="users" size={15} /> Share access
                    </button>
                    <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSharing({ vehicle, mode: "copy" })}>
                      <Icon name="copy" size={15} /> Send a copy
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState compact icon="car" title="No vehicles to share yet" action={<a className="btn btn-primary" href="#/">Go to my garage</a>} />
        )}
      </section>

      <section className="sharing-explainer">
        <div className="card card-pad">
          <Icon name="users" />
          <h3>Share access</h3>
          <p className="muted">Everyone you invite sees and edits the same vehicle — perfect for a household car. Anyone can leave at any time.</p>
        </div>
        <div className="card card-pad">
          <Icon name="copy" />
          <h3>Send a copy</h3>
          <p className="muted">Selling? Send the buyer their own copy of the details and service history. Your record stays as it is.</p>
        </div>
      </section>

      {sharing && <ShareDialog vehicle={sharing.vehicle} mode={sharing.mode} onClose={() => setSharing(null)} />}
    </div>
  );
}
