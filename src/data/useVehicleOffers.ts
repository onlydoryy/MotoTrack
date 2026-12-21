import { useCallback, useEffect, useRef, useState } from "react";
import type { Backend } from "./backend";
import type { VehicleOffer } from "./types";

// Pending vehicle copies and shared-access invitations sent to this account.
export function useVehicleOffers(backend: Backend) {
  const [offers, setOffers] = useState<VehicleOffer[]>([]);
  const [responding, setResponding] = useState<string | null>(null);
  const requestVersion = useRef(0);

  useEffect(() => {
    if (backend.kind !== "cloud") return;
    let active = true;
    let loading = false;

    async function refresh() {
      if (document.hidden || loading) return;
      const version = requestVersion.current;
      loading = true;
      try {
        const loaded = await backend.loadOffers();
        if (active && version === requestVersion.current) setOffers(loaded);
      } catch {
        // A later refresh can recover from a temporary connection failure.
      } finally {
        loading = false;
      }
    }

    void refresh();
    const timer = window.setInterval(() => void refresh(), 15000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [backend]);

  // Accepts or declines an offer. Throws so the caller can show the error.
  const respond = useCallback(async (offer: VehicleOffer, accept: boolean) => {
    setResponding(offer.id);
    try {
      await backend.respondToOffer(offer, accept);
      requestVersion.current++;
      setOffers((current) => current.filter(({ id }) => id !== offer.id));
    } finally {
      setResponding(null);
    }
  }, [backend]);

  return { offers, responding, respond };
}
