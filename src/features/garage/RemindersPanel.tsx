import { useState } from "react";
import type { Reminder } from "../../data/insights";
import { wantedRenewalEvents } from "../../data/insights";
import type { PersonalDocument, Vehicle } from "../../data/types";
import { saveBlob } from "../../data/backend";
import { calendarBlob } from "../../lib/calendar";
import { usePreferences } from "../../lib/preferences";
import { useUi } from "../../components/ui";
import { vehicleTitle } from "../../data/types";
import { daysUntil, relativeDays } from "../../lib/dates";
import { formatDate } from "../../lib/format";
import Icon from "../../components/Icon";
import type { IconName } from "../../components/Icon";
import { routeHref } from "../../app/router";

const kindIcon: Record<Reminder["kind"], IconName> = { tax: "shield", test: "clipboard", maintenance: "wrench", document: "file" };

type Props = { items: Reminder[]; vehicles: Vehicle[]; documents: PersonalDocument[] };

// "Needs attention": expired or upcoming renewals and maintenance across the garage.
export default function RemindersPanel({ items, vehicles, documents }: Props) {
  const ui = useUi();
  const { reminderDays } = usePreferences();
  const [expanded, setExpanded] = useState(false);
  const events = wantedRenewalEvents(vehicles, documents);

  // One .ics file with every upcoming renewal, each with an alert as early as Settings says.
  function exportCalendar() {
    saveBlob(calendarBlob(events), "mototrack-renewals.ics");
    ui.toast(`${events.length} renewal date${events.length === 1 ? "" : "s"} exported. Open the file to add them to your calendar.`);
  }

  const calendarButton = events.length > 0 && (
    <button type="button" className="btn btn-ghost btn-sm" onClick={exportCalendar} title="Download all upcoming renewal dates as a calendar file">
      <Icon name="calendar" size={15} /> Add to calendar
    </button>
  );
  if (!items.length) {
    return (
      <section className="reminders card is-clear animate-in">
        <span className="reminders-clear-icon"><Icon name="shieldCheck" size={22} /></span>
        <div className="reminders-clear-text">
          <strong>All up to date</strong>
          <p className="muted">Nothing due in the next {reminderDays} days.</p>
        </div>
        {calendarButton}
      </section>
    );
  }

  const shown = expanded ? items : items.slice(0, 4);
  return (
    <section className="reminders card animate-in" aria-labelledby="reminders-title">
      <header className="reminders-header">
        <h2 id="reminders-title"><Icon name="bell" /> Needs attention</h2>
        <span className="muted">{items.length} item{items.length === 1 ? "" : "s"}</span>
        {calendarButton}
      </header>
      <ul className="reminder-list stagger">
        {shown.map((item, index) => {
          const vehicle = vehicles.find((entry) => entry.id === item.vehicleId);
          const days = item.detail ? daysUntil(item.detail) : null;
          const href = item.vehicleId ? routeHref({ name: "vehicle", id: item.vehicleId, tab: "overview" }) : routeHref({ name: "documents" });
          const subtitle = item.subtitle ?? (vehicle ? `${vehicleTitle(vehicle)}${vehicle.registration ? ` · ${vehicle.registration}` : ""}` : "");
          return (
            <li key={item.id} style={{ ["--i" as string]: index }}>
              <a className={`reminder tone-${item.tone}`} href={href}>
                <span className="reminder-icon"><Icon name={kindIcon[item.kind]} /></span>
                <span className="reminder-text">
                  <strong>{item.title}</strong>
                  <small>{subtitle}</small>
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
