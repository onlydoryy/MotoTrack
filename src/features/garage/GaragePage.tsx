import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import type { Garage } from "../../data/useGarage";
import { vehicleTypes } from "../../data/types";
import type { PersonalDocument, VehicleType } from "../../data/types";
import { useBackend } from "../../data/backend";
import { reminders, remindersOn, spending } from "../../data/insights";
import { formatCurrency, plural } from "../../lib/format";
import { usePreferences } from "../../lib/preferences";
import Icon from "../../components/Icon";
import { vehicleTypeIcon } from "../../components/vehicleTypeIcon";
import EmptyState from "../../components/EmptyState";
import VehicleCard from "./VehicleCard";
import RemindersPanel from "./RemindersPanel";
import "./garage.css";


type Sort = "favourites" | "newest" | "name" | "mileage-high" | "mileage-low";

const sortLabels: Record<Sort, string> = {
  favourites: "Favourites first",
  newest: "Recently added",
  name: "Name A–Z",
  "mileage-high": "Highest mileage",
  "mileage-low": "Lowest mileage",
};

const typeLabels: Record<VehicleType, string> = { Car: "Cars", Motorcycle: "Motorcycles", Commercial: "Commercial", Other: "Other" };

// Saved between visits so the garage opens the way it was left.
const prefsKey = "mototrack-garage-view";
type Prefs = { sort: Sort; types: VehicleType[] };
function readPrefs(): Prefs {
  try {
    const saved = JSON.parse(localStorage.getItem(prefsKey) ?? "{}") as Partial<Prefs>;
    return {
      sort: saved.sort && saved.sort in sortLabels ? saved.sort : "favourites",
      types: Array.isArray(saved.types) ? saved.types.filter((type) => vehicleTypes.includes(type)) : [],
    };
  } catch {
    return { sort: "favourites", types: [] };
  }
}

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

type Props = { garage: Garage; onAdd: () => void; displayName: string };

// The home screen: a summary, what needs attention, and every vehicle.
export default function GaragePage({ garage, onAdd, displayName }: Props) {
  const { vehicles } = garage;
  const settings = usePreferences();
  const [search, setSearch] = useState("");
  const [prefs, setPrefs] = useState(readPrefs);
  const backend = useBackend();
  // Personal documents (licence, insurance…) feed expiry reminders. Failing to load them is not fatal.
  const [documents, setDocuments] = useState<PersonalDocument[]>([]);
  useEffect(() => {
    let active = true;
    backend.listPersonalDocuments().then((list) => { if (active) setDocuments(list); }, () => undefined);
    return () => { active = false; };
  }, [backend]);

  function updatePrefs(next: Partial<Prefs>) {
    const merged = { ...prefs, ...next };
    setPrefs(merged);
    try { localStorage.setItem(prefsKey, JSON.stringify(merged)); } catch { /* preferences are optional */ }
  }

  const presentTypes = vehicleTypes.filter((type) => vehicles.some((vehicle) => vehicle.type === type));
  const showReminders = remindersOn();
  const due = showReminders ? reminders(vehicles, documents) : [];
  const money = useMemo(() => spending(vehicles), [vehicles]);

  // Search covers make, model, registration, colour, notes and service history.
  const visible = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    const list = vehicles.filter((vehicle) => {
      if (prefs.types.length && !prefs.types.includes(vehicle.type)) return false;
      if (!words.length) return true;
      const text = [
        vehicle.make, vehicle.model, vehicle.year, vehicle.registration, vehicle.colour, vehicle.type, vehicle.notes,
        ...vehicle.serviceRecords.flatMap((record) => [record.description, record.garage ?? ""]),
      ].join(" ").toLowerCase();
      return words.every((word) => text.includes(word));
    });
    const name = (vehicle: typeof list[number]) => `${vehicle.make} ${vehicle.model}`.trim().toLowerCase();
    return [...list].sort((a, b) => {
      switch (prefs.sort) {
        case "name": return name(a).localeCompare(name(b));
        case "mileage-high": return b.mileage - a.mileage;
        case "mileage-low": return a.mileage - b.mileage;
        case "newest": return b.dateAdded - a.dateAdded;
        default:
          if (Boolean(a.favorite) !== Boolean(b.favorite)) return a.favorite ? -1 : 1;
          return b.dateAdded - a.dateAdded;
      }
    });
  }, [vehicles, search, prefs]);

  const filtered = search.trim() !== "" || prefs.types.length > 0;

  if (!vehicles.length) {
    return (
      <div className="page">
        <div className="garage-welcome card animate-in">
          <div className="garage-welcome-art" aria-hidden="true">
            <span><Icon name="car" size={34} /></span>
            <span><Icon name="bike" size={34} /></span>
            <span><Icon name="truck" size={34} /></span>
          </div>
          <span className="eyebrow">Welcome to MotoTrack</span>
          <h1>Your garage starts here</h1>
          <p className="muted">Add your first vehicle to track motor tax, NCT, servicing, costs and paperwork in one place.</p>
          <button type="button" className="btn btn-primary btn-lg" onClick={onAdd}>
            <Icon name="plus" /> Add your first vehicle
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page garage-page">
      <section className="garage-hero animate-in">
        <div>
          <span className="eyebrow">{greeting()}{displayName ? `, ${displayName.split(" ")[0]}` : ""}</span>
          <h1>My garage</h1>
        </div>
        <dl className="garage-stats">
          <div>
            <dt>Vehicles</dt>
            <dd>{vehicles.length}</dd>
          </div>
          {settings.spending && (
            <div>
              <dt>Spent this year</dt>
              <dd>{formatCurrency(money.thisYear, true)}</dd>
            </div>
          )}
          {showReminders && (
            <div className={due.length ? "has-alert" : ""}>
              <dt>Needs attention</dt>
              <dd>{due.length || <Icon name="check" size={22} />}</dd>
            </div>
          )}
        </dl>
      </section>

      {showReminders && <RemindersPanel items={due} vehicles={vehicles} documents={documents} />}

      <section className="garage-toolbar" aria-label="Find vehicles">
        <label className="search garage-search">
          <Icon name="search" />
          <input className="input" type="search" value={search} onChange={(event) => setSearch(event.target.value)}
            placeholder="Search vehicles, registrations or service work…" aria-label="Search garage" />
        </label>
        {presentTypes.length > 1 && (
          <div className="type-filters" role="group" aria-label="Filter by type">
            {presentTypes.map((type) => {
              const on = prefs.types.includes(type);
              return (
                <button key={type} type="button" className={`filter-chip type-${type.toLowerCase()}`} aria-pressed={on}
                  onClick={() => updatePrefs({ types: on ? prefs.types.filter((item) => item !== type) : [...prefs.types, type] })}>
                  <Icon name={vehicleTypeIcon[type]} size={16} />
                  {typeLabels[type]}
                  <span className="filter-count">{vehicles.filter((vehicle) => vehicle.type === type).length}</span>
                </button>
              );
            })}
          </div>
        )}
        <label className="sort-select">
          <Icon name="sliders" size={16} />
          <span className="visually-hidden">Sort vehicles</span>
          <select className="input" value={prefs.sort} onChange={(event) => updatePrefs({ sort: event.target.value as Sort })}>
            {Object.entries(sortLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </section>

      {filtered && (
        <p className="result-count muted" aria-live="polite">
          Showing {plural(visible.length, "vehicle")} of {vehicles.length}
        </p>
      )}

      {visible.length ? (
        <div className={`vehicle-grid stagger ${settings.garageLayout === "compact" ? "is-compact" : ""}`}>
          {visible.map((vehicle, index) => (
            <VehicleCard key={vehicle.id} vehicle={vehicle} style={{ "--i": index } as CSSProperties}
              onToggleFavorite={() => void garage.save({ ...vehicle, favorite: !vehicle.favorite })} />
          ))}
          <button type="button" className="vehicle-card add-card" onClick={onAdd} style={{ "--i": visible.length } as CSSProperties}>
            <span className="add-card-icon"><Icon name="plus" size={26} /></span>
            <strong>Add a vehicle</strong>
            <small className="muted">Car, motorcycle, van or anything else</small>
          </button>
        </div>
      ) : (
        <EmptyState icon="search" title="No vehicles match"
          text="Try a different search, or clear the filters."
          action={<button type="button" className="btn" onClick={() => { setSearch(""); updatePrefs({ types: [] }); }}>Clear filters</button>} />
      )}
    </div>
  );
}
