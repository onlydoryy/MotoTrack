import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { useBackend } from "../data/backend";
import { useGarage } from "../data/useGarage";
import { useVehicleOffers } from "../data/useVehicleOffers";
import { useUi } from "../components/ui";
import Icon from "../components/Icon";
import type { IconName } from "../components/Icon";
import AppHeader from "./AppHeader";
import CommandPalette from "./CommandPalette";
import { navigate, pageKey, useRoute } from "./router";
import { getPreferences, usePreferences } from "../lib/preferences";
import { useAccount } from "../features/account/useAccount";
import GaragePage from "../features/garage/GaragePage";
import AddVehicleDialog from "../features/garage/AddVehicleDialog";
import VehiclePage from "../features/vehicle/VehiclePage";
import EmptyState from "../components/EmptyState";
import { GarageSkeleton } from "../features/garage/GarageSkeleton";

// Less-visited pages load on demand so the garage appears as quickly as possible.
const InsightsPage = lazy(() => import("../features/insights/InsightsPage"));
const SharingPage = lazy(() => import("../features/sharing/SharingPage"));
const PersonalDocumentsPage = lazy(() => import("../features/account/PersonalDocumentsPage"));
const ProfilePage = lazy(() => import("../features/account/ProfilePage"));
const SettingsPage = lazy(() => import("../features/settings/SettingsPage"));

// Shown when a link leads to a section that is switched off in Settings.
function TurnedOff({ icon, name }: { icon: IconName; name: string }) {
  return (
    <div className="page">
      <EmptyState icon={icon} title={`The ${name} page is turned off`} text="Your records are safe. Turn it back on in Settings to see them."
        action={<a className="btn btn-primary" href="#/settings">Open settings</a>} />
    </div>
  );
}

// The signed-in (or demo) app: header, current page and app-wide dialogs.
export default function App() {
  const backend = useBackend();
  const ui = useUi();
  const route = useRoute();
  const garage = useGarage(backend);
  const offers = useVehicleOffers(backend);
  const account = useAccount(backend);
  const prefs = usePreferences();
  const [adding, setAdding] = useState(false);
  const [searching, setSearching] = useState(false);
  const openAdd = useCallback(() => setAdding(true), []);
  const { theme, setTheme } = account;
  const toggleTheme = useCallback(() => void setTheme(theme === "dark" ? "bright" : "dark"), [theme, setTheme]);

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

  // Keyboard shortcuts: Ctrl/⌘+K (or "/") opens quick search, "n" opens Add vehicle.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!document.querySelector("dialog[open]")) setSearching(true);
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || !getPreferences().shortcuts) return;
      if (target.closest("input, textarea, select, [contenteditable], dialog")) return;
      if (event.key === "/") {
        event.preventDefault();
        setSearching(true);
      } else if (event.key === "n") {
        event.preventDefault();
        setAdding(true);
      }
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
        if (!prefs.insights) return <TurnedOff icon="chart" name="Insights" />;
        return garage.ready ? <InsightsPage vehicles={garage.vehicles} /> : <GarageSkeleton />;
      case "sharing":
        // Invitations can always be answered, even with sharing switched off.
        if (!prefs.sharing && !offers.offers.length) return <TurnedOff icon="share" name="Sharing" />;
        return <SharingPage garage={garage} offers={offers} />;
      case "documents":
        if (!prefs.personalDocuments) return <TurnedOff icon="file" name="My documents" />;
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
      <AppHeader route={route} account={account} offerCount={offers.offers.length} onAdd={openAdd} onSearch={() => setSearching(true)} />

      {backend.kind === "demo" && (
        <div className="demo-banner">
          <Icon name="sparkles" size={16} />
          <span>Demo garage<span className="hide-mobile"> · changes stay in this browser</span></span>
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
        <Suspense fallback={<div className="page-loading"><span className="spinner" /></div>}>{renderPage()}</Suspense>
      </main>

      {searching && (
        <CommandPalette vehicles={garage.vehicles} theme={theme} onClose={() => setSearching(false)}
          onAddVehicle={openAdd} onToggleTheme={toggleTheme} />
      )}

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
