import { useState } from "react";
import type { Reminder } from "../../data/insights";
import type { Vehicle } from "../../data/types";
import { vehicleTitle } from "../../data/types";
import { daysUntil, relativeDays } from "../../lib/dates";
import { formatDate } from "../../lib/format";
import Icon from "../../components/Icon";
import type { IconName } from "../../components/Icon";
import { routeHref } from "../../app/router";

const kindIcon: Record<Reminder["kind"], IconName> = { tax: "shield", test: "clipboard", maintenance: "wrench" };

// "Needs attention": expired or upcoming renewals and maintenance across the garage.
export default function RemindersPanel({ items, vehicles }: { items: Reminder[]; vehicles: Vehicle[] }) {
  const [expanded, setExpanded] = useState(false);
  if (!items.length) {
    return (
      <section className="reminders card is-clear animate-in">
        <span className="reminders-clear-icon"><Icon name="shieldCheck" size={22} /></span>
        <div>
          <strong>All up to date</strong>
          <p className="muted">No renewals or maintenance due in the next 30 days.</p>
        </div>
      </section>
    );
  }

  const shown = expanded ? items : items.slice(0, 4);
  return (
    <section className="reminders card animate-in" aria-labelledby="reminders-title">
      <header className="reminders-header">
        <h2 id="reminders-title"><Icon name="bell" /> Needs attention</h2>
        <span className="muted">{items.length} item{items.length === 1 ? "" : "s"}</span>
      </header>
      <ul className="reminder-list stagger">
        {shown.map((item, index) => {
          const vehicle = vehicles.find((entry) => entry.id === item.vehicleId);
          const days = item.detail ? daysUntil(item.detail) : null;
          const tab = item.kind === "maintenance" ? "overview" : "overview";
          return (
            <li key={item.id} style={{ ["--i" as string]: index }}>
              <a className={`reminder tone-${item.tone}`} href={routeHref({ name: "vehicle", id: item.vehicleId, tab })}>
                <span className="reminder-icon"><Icon name={kindIcon[item.kind]} /></span>
                <span className="reminder-text">
                  <strong>{item.title}</strong>
                  <small>{vehicle ? vehicleTitle(vehicle) : ""}{vehicle?.registration ? ` · ${vehicle.registration}` : ""}</small>
                </span>
                <span className="reminder-when">
                  {days !== null && <strong>{relativeDays(days)}</strong>}
                  {item.detail && <small>{formatDate(item.detail)}</small>}
                </span>
                <Icon name="chevronRight" className="reminder-chevron" />
              </a>
            </li>
          );
        })}
      </ul>
      {items.length > 4 && (
        <button type="button" className="btn btn-ghost btn-sm reminders-more" onClick={() => setExpanded(!expanded)}>
          {expanded ? "Show less" : `Show all ${items.length}`}
        </button>
      )}
    </section>
  );
}
