import { useMemo } from "react";
import type { Vehicle } from "../../data/types";
import type { Garage } from "../../data/useGarage";
import { maintenanceSchedule } from "../../data/maintenance";
import { mileageHistory, spending, yearlyDistance } from "../../data/insights";
import { formatCurrency, formatDate, formatMileage } from "../../lib/format";
import { relativeDays } from "../../lib/dates";
import { distanceUnit, perDistance } from "../../lib/units";
import { usePreferences } from "../../lib/preferences";
import Icon from "../../components/Icon";
import BarChart from "../../components/charts/BarChart";
import LineChart from "../../components/charts/LineChart";
import EmptyState from "../../components/EmptyState";
import { routeHref } from "../../app/router";
import StatusCards from "./StatusCards";

const shortDate = new Intl.DateTimeFormat("en-IE", { month: "short", year: "numeric" });

// At-a-glance view: renewals, maintenance schedule, spending and mileage.
export default function OverviewTab({ vehicle, garage }: { vehicle: Vehicle; garage: Garage }) {
  const prefs = usePreferences();
  const schedule = maintenanceSchedule(vehicle);
  const money = useMemo(() => spending([vehicle]), [vehicle]);
  const mileage = useMemo(() => mileageHistory(vehicle), [vehicle]);
  const perYear = yearlyDistance(mileage);
  const recent = [...vehicle.serviceRecords].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const empty = !(prefs.renewals || prefs.maintenance || prefs.spending || prefs.mileageChart || prefs.recentActivity);
  const historyHref = routeHref({ name: "vehicle", id: vehicle.id, tab: "history" });

  return (
    <div className="overview">
      {prefs.renewals && <StatusCards vehicle={vehicle} garage={garage} />}
      {empty && (
        <EmptyState icon="sliders" title="Your overview is empty" text="Everything on this page is turned off in Settings."
          action={<a className="btn btn-primary" href={routeHref({ name: "settings" })}>Open settings</a>} />
      )}

      <div className="overview-grid">
        {prefs.maintenance && (
          <section className="card card-pad overview-schedule">
            <header className="section-header">
              <h2><Icon name="wrench" /> Maintenance</h2>
              <a href={historyHref} className="btn btn-ghost btn-sm">Log work</a>
            </header>
            {schedule.length ? (
              <ul className="schedule-list">
                {schedule.slice(0, 6).map((item) => (
                  <li key={item.item} className={`tone-${item.tone}`}>
                    <div className="schedule-row">
                      <strong>{item.item}</strong>
                      <span className="schedule-due">
                        {item.tone === "bad" ? "Overdue" : "Due"}{" "}
                        {item.daysLeft !== null ? relativeDays(item.daysLeft) : ""}
                        {item.daysLeft !== null && item.kmLeft !== null ? " or " : ""}
                        {item.kmLeft !== null ? (item.kmLeft < 0 ? `${formatMileage(-item.kmLeft)} ago` : `in ${formatMileage(item.kmLeft)}`) : ""}
                      </span>
                    </div>
                    <span className="meter" aria-hidden="true"><span style={{ width: `${Math.max(4, item.progress * 100)}%` }} /></span>
                    <small className="muted">Last done {formatDate(item.lastDate)} at {formatMileage(item.lastMileage)}</small>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState compact icon="wrench" title="No schedule yet"
                text="Log a service with jobs like an oil change and MotoTrack will estimate when each is next due." />
            )}
            {schedule.length > 0 && <p className="fine-print">Estimates use typical intervals. Always follow your handbook.</p>}
          </section>
        )}

        {prefs.spending && (
          <section className="card card-pad overview-spending">
            <header className="section-header">
              <h2><Icon name="euro" /> Spending</h2>
              <span className="muted">Last 12 months</span>
            </header>
            <div className="stat-row">
              <div><small className="muted">Last 12 months</small><strong>{formatCurrency(money.last12Months, true)}</strong></div>
              <div><small className="muted">All time</small><strong>{formatCurrency(money.total, true)}</strong></div>
              <div>
                <small className="muted">Per {distanceUnit()}</small>
                <strong>{money.costPerKm !== null ? formatCurrency(perDistance(money.costPerKm)) : "—"}</strong>
              </div>
            </div>
            {money.total > 0
              ? <BarChart label="Spending per month, last 12 months" format={(value) => formatCurrency(value, true)}
                  data={money.months.map((month) => ({ key: month.key, label: month.label, value: month.total }))} />
              : <p className="muted">Add a cost when you log work to see spending here.</p>}
          </section>
        )}

        {prefs.mileageChart && (
          <section className="card card-pad overview-mileage">
            <header className="section-header">
              <h2><Icon name="gauge" /> Mileage</h2>
              {perYear !== null && <span className="muted">≈ {formatMileage(perYear)} / year</span>}
            </header>
            {mileage.length >= 2
              ? <LineChart label="Odometer readings over time" format={formatMileage}
                  points={mileage.map((point) => ({ x: Date.parse(point.date), y: point.mileage, label: shortDate.format(new Date(point.date)) }))} />
              : <p className="muted">Mileage from your service records will be charted here.</p>}
          </section>
        )}

        {prefs.recentActivity && (
          <section className="card card-pad overview-recent">
            <header className="section-header">
              <h2><Icon name="history" /> Recent activity</h2>
              {recent.length > 0 && <a href={historyHref} className="btn btn-ghost btn-sm">View all</a>}
            </header>
            {recent.length ? (
              <ul className="timeline">
                {recent.map((record) => (
                  <li key={record.id} className={record.kind === "Repair" ? "is-repair" : ""}>
                    <span className="timeline-dot" />
                    <div>
                      <strong>{record.description || (record.kind ?? "Service")}</strong>
                      <small className="muted">
                        {formatDate(record.date)} · {formatMileage(record.mileage)}{record.cost ? ` · ${formatCurrency(record.cost)}` : ""}
                      </small>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState compact icon="history" title="No history yet" text="Your services and repairs will appear here."
                action={<a className="btn btn-primary btn-sm" href={historyHref}><Icon name="plus" /> Log first service</a>} />
            )}
          </section>
        )}
      </div>
    </div>
  );
}
