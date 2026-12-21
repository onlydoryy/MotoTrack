import { useState } from "react";
import type { FormEvent } from "react";
import type { Vehicle } from "../../data/types";
import type { Garage } from "../../data/useGarage";
import { testName } from "../../data/insights";
import { expiryStatus, relativeDays } from "../../lib/dates";
import { formatDate } from "../../lib/format";
import Icon from "../../components/Icon";
import type { IconName } from "../../components/Icon";
import StatusChip from "../../components/StatusChip";
import { useUi } from "../../components/ui";
import { saveBlob } from "../../data/backend";
import { renewalEvents } from "../../data/insights";
import { usePreferences } from "../../lib/preferences";
import { calendarBlob } from "../../lib/calendar";

type Field = "taxExpiry" | "testExpiry";

const officialSites: Record<string, { href: string; label: string }> = {
  tax: { href: "https://www.motortax.ie/OMT/", label: "motortax.ie" },
  NCT: { href: "https://www.ncts.ie/check-nct-due-date/", label: "ncts.ie" },
  CVRT: { href: "https://www.cvrt.ie/", label: "cvrt.ie" },
};

// Motor tax and NCT/CVRT cards with an inline date editor and links to the official sites.
export default function StatusCards({ vehicle, garage }: { vehicle: Vehicle; garage: Garage }) {
  const test = testName(vehicle);
  const cards: { field: Field; title: string; icon: IconName; site: { href: string; label: string } }[] = [
    { field: "taxExpiry", title: "Motor tax", icon: "shield", site: officialSites.tax },
  ];
  if (test) cards.push({ field: "testExpiry", title: test, icon: "clipboard", site: officialSites[test] });

  return (
    <div className="status-cards">
      {cards.map((card) => <StatusCard key={card.field} {...card} vehicle={vehicle} garage={garage} />)}
    </div>
  );
}

type CardProps = { field: Field; title: string; icon: IconName; site: { href: string; label: string }; vehicle: Vehicle; garage: Garage };

function StatusCard({ field, title, icon, site, vehicle, garage }: CardProps) {
  const ui = useUi();
  const { reminders } = usePreferences();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(vehicle[field]);
  const status = expiryStatus(vehicle[field]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (await garage.save({ ...vehicle, [field]: value })) {
      setEditing(false);
      ui.toast(`${title} date saved.`);
    }
  }

  // Download a single .ics event for this renewal date.
  function addToCalendar() {
    const kind = field === "taxExpiry" ? "tax" : "test";
    const event = renewalEvents([vehicle]).find((item) => item.uid.endsWith(`-${kind}`));
    if (!event) return;
    saveBlob(calendarBlob([event]), `${title.toLowerCase().replace(/\s+/g, "-")}-${vehicle.registration || "vehicle"}.ics`);
    ui.toast("Calendar event downloaded. Open it to add the reminder.");
  }

  return (
    <section className={`status-card card tone-${status.tone}`}>
      <header>
        <span className="status-card-icon"><Icon name={icon} /></span>
        <h3>{title}</h3>
        <StatusChip tone={status.tone}>{status.label}</StatusChip>
      </header>
      {editing ? (
        <form className="status-card-form" onSubmit={save}>
          <label className="field">
            <span>Expiry date</span>
            <input type="date" value={value} onChange={(event) => setValue(event.target.value)} data-autofocus autoFocus />
          </label>
          <div className="form-actions">
            <button type="button" className="btn btn-sm" onClick={() => { setEditing(false); setValue(vehicle[field]); }}>Cancel</button>
            <button type="submit" className="btn btn-sm btn-primary" disabled={garage.busy}>Save</button>
          </div>
        </form>
      ) : (
        <>
          <p className="status-card-date">
            {vehicle[field] ? (
              <>
                <strong>{formatDate(vehicle[field])}</strong>
                <span className="muted">{status.daysLeft !== null && (status.daysLeft < 0 ? `Expired ${relativeDays(status.daysLeft)}` : `Expires ${relativeDays(status.daysLeft)}`)}</span>
              </>
            ) : <span className="muted">No expiry date recorded</span>}
          </p>
          <footer>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setValue(vehicle[field]); setEditing(true); }}>
              <Icon name="pencil" size={15} /> {vehicle[field] ? "Change date" : "Add date"}
            </button>
            {reminders && status.daysLeft !== null && status.daysLeft >= 0 && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={addToCalendar} title="Add to calendar">
                <Icon name="calendar" size={15} /> Remind me
              </button>
            )}
            <a className="btn btn-ghost btn-sm" href={site.href} target="_blank" rel="noopener noreferrer">
              {site.label} <Icon name="external" size={14} />
            </a>
          </footer>
        </>
      )}
    </section>
  );
}
