import { useEffect, useRef, useState } from "react";
import { supabase } from "./supabase";

// "copy": an independent copy of someone's vehicle. "invite": shared access to the same vehicle.
export type VehicleOfferKind = "copy" | "invite";

export type VehicleOffer = {
  id: string;
  kind: VehicleOfferKind;
  make: string;
  model: string;
  colour: string;
  registration: string;
  sender_name: string;
};

const acceptRpc = {
  copy: ["accept_mototrack_vehicle_share", "share_id"],
  invite: ["accept_mototrack_vehicle_invite", "invite_id"],
} as const;

export function useVehicleOffers(accountId: string) {
  const [offers, setOffers] = useState<VehicleOffer[]>([]);
  const [accepting, setAccepting] = useState<string | null>(null);
  const [error, setError] = useState("");
  const requestVersion = useRef(0);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    let active = true;
    let loading = false;

    async function refresh() {
      if (document.hidden || loading) return;
      const version = requestVersion.current;
      loading = true;
      try {
        const [copies, invites] = await Promise.all([
          client!.rpc("pending_mototrack_vehicle_shares"),
          client!.rpc("pending_mototrack_vehicle_invites"),
        ]);
        if (active && version === requestVersion.current && !copies.error && !invites.error
          && Array.isArray(copies.data) && Array.isArray(invites.data)) {
          setOffers([
            ...(invites.data as Omit<VehicleOffer, "kind">[]).map((offer) => ({ ...offer, kind: "invite" as const })),
            ...(copies.data as Omit<VehicleOffer, "kind">[]).map((offer) => ({ ...offer, kind: "copy" as const })),
          ]);
        }
      } catch {
        // A later refresh can recover from a temporary connection failure.
      } finally {
        loading = false;
      }
    }

    void refresh();
    const timer = window.setInterval(() => void refresh(), 5000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [accountId]);

  async function respond(offer: VehicleOffer, accept: boolean) {
    if (!supabase || accepting) return false;
    setAccepting(offer.id);
    setError("");
    try {
      const [name, argument] = accept ? acceptRpc[offer.kind] : ["decline_mototrack_vehicle_invite", "invite_id"];
      const { error } = await supabase.rpc(name, { [argument]: offer.id });
      if (error) throw error;
      requestVersion.current++;
      setOffers((current) => current.filter(({ id }) => id !== offer.id));
      return true;
    } catch {
      setError(accept ? "Could not add this vehicle. Try again." : "Could not decline this invitation. Try again.");
      return false;
    } finally {
      setAccepting(null);
    }
  }

  return {
    offers, accepting, error,
    accept: (offer: VehicleOffer) => respond(offer, true),
    decline: (offer: VehicleOffer) => respond(offer, false),
  };
}
