import { useEffect, useRef } from "react";
import type { Vehicle } from "../../data/types";
import type { Garage } from "../../data/useGarage";
import { routeHref } from "../../app/router";
import type { VehicleTab } from "../../app/router";
import Icon from "../../components/Icon";
import type { IconName } from "../../components/Icon";
import VehicleHero from "./VehicleHero";
import OverviewTab from "./OverviewTab";
import DetailsTab from "./DetailsTab";
import HistoryTab from "../service/HistoryTab";
import DocumentsTab from "../documents/DocumentsTab";
import FuelTab from "../fuel/FuelTab";
import "./vehicle.css";
import { usePreferences } from "../../lib/preferences";

type Props = { vehicle: Vehicle; tab: VehicleTab; garage: Garage };

// One vehicle: hero header, tab bar and the selected tab.
export default function VehiclePage({ vehicle, tab: requestedTab, garage }: Props) {
  const prefs = usePreferences();
  const allTabs: { id: VehicleTab; label: string; icon: IconName; count?: number }[] = [
    { id: "overview", label: "Overview", icon: "grid" },
    { id: "history", label: "Service history", icon: "history", count: vehicle.serviceRecords.length },
    { id: "fuel", label: "Fuel", icon: "fuel" },
    { id: "documents", label: "Documents", icon: "file", count: vehicle.documents.length },
    { id: "details", label: "Details", icon: "info" },
  ];
  // Tabs switched off in Settings disappear; an old link to one opens the overview instead.
  const tabs = allTabs.filter(({ id }) => (id !== "fuel" || prefs.fuel) && (id !== "documents" || prefs.documents));
  const tab = tabs.some(({ id }) => id === requestedTab) ? requestedTab : "overview";

  // On narrow screens the tab bar scrolls sideways; keep the active tab visible.
  const tabBar = useRef<HTMLElement>(null);
  const firstPosition = useRef(true);
  useEffect(() => {
    const bar = tabBar.current;
    const current = bar?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!bar || !current) return;
    const left = current.offsetLeft - bar.offsetLeft;
    if (left < bar.scrollLeft || left + current.offsetWidth > bar.scrollLeft + bar.clientWidth) {
      // Jump straight there on arrival; glide when switching tabs.
      bar.scrollTo({ left: left - 16, behavior: firstPosition.current ? "instant" : "smooth" });
    }
    firstPosition.current = false;
  }, [tab]);

  return (
    <div className="page vehicle-page">
      <a className="back-link" href="#/"><Icon name="arrowLeft" size={16} /> My garage</a>
      <VehicleHero vehicle={vehicle} garage={garage} />

      <nav className="tabs" aria-label="Vehicle sections" ref={tabBar}>
        {tabs.map((item) => (
          <a key={item.id} href={routeHref({ name: "vehicle", id: vehicle.id, tab: item.id })}
            aria-current={tab === item.id ? "page" : undefined}>
            <Icon name={item.icon} size={17} />
            <span>{item.label}</span>
            {item.count !== undefined && item.count > 0 && <span className="tab-count">{item.count}</span>}
          </a>
        ))}
      </nav>

      <div className="tab-panel animate-in" key={tab}>
        {tab === "overview" && <OverviewTab vehicle={vehicle} garage={garage} />}
        {tab === "history" && <HistoryTab vehicle={vehicle} garage={garage} />}
        {tab === "fuel" && <FuelTab vehicle={vehicle} garage={garage} />}
        {tab === "documents" && <DocumentsTab vehicle={vehicle} garage={garage} />}
        {tab === "details" && <DetailsTab vehicle={vehicle} garage={garage} />}
      </div>
    </div>
  );
}
