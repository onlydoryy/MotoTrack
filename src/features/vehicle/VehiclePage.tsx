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

type Props = { vehicle: Vehicle; tab: VehicleTab; garage: Garage };

// One vehicle: hero header, tab bar and the selected tab.
export default function VehiclePage({ vehicle, tab, garage }: Props) {
  const tabs: { id: VehicleTab; label: string; icon: IconName; count?: number }[] = [
    { id: "overview", label: "Overview", icon: "grid" },
    { id: "history", label: "Service history", icon: "history", count: vehicle.serviceRecords.length },
    { id: "fuel", label: "Fuel", icon: "fuel" },
    { id: "documents", label: "Documents", icon: "file", count: vehicle.documents.length },
    { id: "details", label: "Details", icon: "info" },
  ];

  return (
    <div className="page vehicle-page">
      <a className="back-link" href="#/"><Icon name="arrowLeft" size={16} /> My garage</a>
      <VehicleHero vehicle={vehicle} garage={garage} />

      <nav className="tabs" aria-label="Vehicle sections">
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
