import { useEffect, useState } from "react";
import { useBackend } from "../data/backend";
import { useGarage } from "../data/useGarage";
import { useVehicleOffers } from "../data/useVehicleOffers";
import { useUi } from "../components/ui";
import Icon from "../components/Icon";
import AppHeader from "./AppHeader";
import { navigate, pageKey, useRoute } from "./router";
import { useAccount } from "../features/account/useAccount";
import GaragePage from "../features/garage/GaragePage";
import AddVehicleDialog from "../features/garage/AddVehicleDialog";
import VehiclePage from "../features/vehicle/VehiclePage";
import InsightsPage from "../features/insights/InsightsPage";
import SharingPage from "../features/sharing/SharingPage";
import PersonalDocumentsPage from "../features/account/PersonalDocumentsPage";
import ProfilePage from "../features/account/ProfilePage";
import SettingsPage from "../features/account/SettingsPage";
import EmptyState from "../components/EmptyState";
import { GarageSkeleton } from "../features/garage/GarageSkeleton";

// The signed-in (or demo) app: header, current page and app-wide dialogs.
export default function App() {
  const backend = useBackend();
  const ui = useUi();
  const route = useRoute();
  const garage = useGarage(backend);
  const offers = useVehicleOffers(backend);
  const account = useAccount(backend);
  const [adding, setAdding] = useState(false);

  // Write failures appear as a toast; load failures get a full-page message below.
  const { ready, error, clearError } = garage;
  useEffect(() => {
    if (ready && error) {
      ui.toast(error, "bad");
      clearError();
    }
  }, [ready, error, clearError, ui]);

  // Start each new page at the top, like a normal website.
  const key = pageKey(route);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [key]);

  // Keyboard shortcut: "n" opens Add vehicle from anywhere outside a text field.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if (event.key !== "n" || event.metaKey || event.ctrlKey || event.altKey) return;
      if (target.closest("input, textarea, select, [contenteditable], dialog")) return;
      event.preventDefault();
      setAdding(true);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function renderPage() {
    if (!garage.ready && garage.error) {
      return (
        <EmptyState icon="alert" title="Your garage couldn't load" text={garage.error}
          action={<button type="button" className="btn btn-primary" onClick={garage.reload}>Try again</button>} />
      );
    }
    switch (route.name) {
      case "garage":
        return garage.ready ? <GaragePage garage={garage} onAdd={() => setAdding(true)} displayName={account.displayName} /> : <GarageSkeleton />;
      case "vehicle": {
        if (!garage.ready) return <GarageSkeleton detail />;
        const vehicle = garage.vehicles.find((item) => item.id === route.id);
        return vehicle
          ? <VehiclePage key={vehicle.id} vehicle={vehicle} tab={route.tab} garage={garage} />
          : <EmptyState icon="car" title="Vehicle not found" text="It may have been removed, or you no longer share it."
              action={<a className="btn btn-primary" href="#/">Back to my garage</a>} />;
      }
      case "insights":
        return garage.ready ? <InsightsPage vehicles={garage.vehicles} /> : <GarageSkeleton />;
      case "sharing":
        return <SharingPage garage={garage} offers={offers} />;
      case "documents":
        return <PersonalDocumentsPage />;
      case "profile":
        return <ProfilePage account={account} vehicleCount={garage.vehicles.length} />;
      case "settings":
        return <SettingsPage account={account} />;
    }
  }

  return (
    <div className="app">
      <div className={`progress-bar ${garage.busy ? "is-active" : ""}`} aria-hidden="true" />
      <AppHeader route={route} account={account} offerCount={offers.offers.length} onAdd={() => setAdding(true)} />

      {backend.kind === "demo" && (
        <div className="demo-banner">
          <Icon name="sparkles" size={16} />
          <span>You're exploring the demo garage. Changes stay in this browser.</span>
          <button type="button" className="link-button" onClick={() => void backend.signOut()}>Exit demo</button>
        </div>
      )}

      {garage.ready && garage.legacyCount > 0 && route.name === "garage" && (
        <div className="page notice-row">
          <div className="notice tone-info">
            <Icon name="info" />
            <span>This browser has {garage.legacyCount} vehicle record(s) from an older MotoTrack. Import them into your account?</span>
            <button type="button" className="btn btn-sm notice-action" disabled={garage.busy}
              onClick={() => void garage.importLocal().then((ok) => ok && ui.toast("Browser records imported."))}>
              Import records
            </button>
          </div>
        </div>
      )}

      <main className="app-main" key={key}>
        {renderPage()}
      </main>

      {adding && (
        <AddVehicleDialog
          garage={garage}
          onClose={() => setAdding(false)}
          onAdded={(id) => {
            setAdding(false);
            ui.toast("Vehicle added to your garage.");
            navigate({ name: "vehicle", id, tab: "overview" });
          }}
        />
      )}
    </div>
  );
}
