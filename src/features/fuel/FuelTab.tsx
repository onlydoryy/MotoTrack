import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import type { FuelEntry, Vehicle } from "../../data/types";
import type { Garage } from "../../data/useGarage";
import { errorMessage } from "../../data/backend";
import { fuelStats } from "../../data/fuel";
import { currencySymbol, formatCurrency, formatDate, formatMileage, formatNumber } from "../../lib/format";
import { distanceUnit, economyUnit, lowerIsBetter, perDistance, toEconomy } from "../../lib/units";
import Icon from "../../components/Icon";
import EmptyState from "../../components/EmptyState";
import LineChart from "../../components/charts/LineChart";
import { useUi } from "../../components/ui";
import { useFuelLog } from "./useFuelLog";
import FuelFormDialog from "./FuelFormDialog";
import "./fuel.css";

// L/100 km → the unit chosen in Settings, as a number with one decimal.
const economyText = (per100: number | null) => per100 === null ? "—" : toEconomy(per100).toFixed(1);
const pricePerLitre = (value: number | null) => value === null ? "—" : `${currencySymbol()}${value.toFixed(3)}`;

// Fill-ups, fuel economy and fuel spending for one vehicle.
export default function FuelTab({ vehicle, garage }: { vehicle: Vehicle; garage: Garage }) {
  const ui = useUi();
  const log = useFuelLog(vehicle.id);
  const [editing, setEditing] = useState<FuelEntry | "new" | null>(null);
  const stats = useMemo(() => fuelStats(log.entries), [log.entries]);
  // Economy of each full fill, keyed by entry, for the list.
  const economyById = useMemo(() => new Map(stats.economy.map((point) => [point.entryId, point.per100])), [stats.economy]);

  async function remove(entry: FuelEntry) {
    const ok = await ui.confirm({
      title: "Delete this fill-up?",
      message: `${formatNumber(entry.litres)} L on ${formatDate(entry.date)} will be removed from the fuel log.`,
      confirmLabel: "Delete", danger: true,
    });
    if (!ok) return;
    try {
      await log.remove(entry);
      ui.toast("Fill-up deleted.");
    } catch (caught) {
      ui.toast(errorMessage(caught), "bad");
    }
  }

  if (!log.ready) {
    return <div className="fuel-loading"><span className="skeleton" /><span className="skeleton" /><span className="skeleton" /></div>;
  }
  if (log.unavailable) {
    return (
      <EmptyState icon="fuel" title="Fuel log coming soon"
        text="The fuel log needs a quick database update on the server. Once it's applied, your fill-ups will appear here." />
    );
  }
  if (log.error) {
    return (
      <EmptyState icon="alert" title="The fuel log couldn't load" text={log.error}
        action={<button type="button" className="btn btn-primary" onClick={() => void log.reload()}>Try again</button>} />
    );
  }

  const addButton = (
    <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
      <Icon name="plus" /> Log fill-up
    </button>
  );

  return (
    <div className="fuel">
      {log.entries.length === 0 ? (
        <EmptyState icon="fuel" title="Track every fill-up"
          text="Log fill-ups to see your real-world fuel economy, what you pay per litre and what fuel costs you each year."
          action={addButton} />
      ) : (
        <>
          <section className="fuel-kpis">
            <div className="card fuel-kpi is-primary">
              <small>Average economy</small>
              <strong>{economyText(stats.averagePer100)}<span> {economyUnit()}</span></strong>
              {stats.averagePer100 !== null && <small className="muted">≈ {lowerIsBetter() ? `${formatNumber(Math.round(282.481 / stats.averagePer100))} mpg` : `${stats.averagePer100.toFixed(1)} L/100 km`}</small>}
            </div>
            <div className="card fuel-kpi">
              <small>Last full tank</small>
              <strong>{economyText(stats.latestPer100)}<span> {economyUnit()}</span></strong>
              {stats.latestPer100 !== null && stats.averagePer100 !== null && <Comparison latest={stats.latestPer100} average={stats.averagePer100} />}
            </div>
            <div className="card fuel-kpi">
              <small>Average price</small>
              <strong>{pricePerLitre(stats.averagePrice)}<span>/L</span></strong>
              {stats.costPer100 !== null && <small className="muted">{formatCurrency(perDistance(stats.costPer100))} per 100 {distanceUnit()}</small>}
            </div>
            <div className="card fuel-kpi">
              <small>Fuel, last 12 months</small>
              <strong>{formatCurrency(stats.lastYearCost, true)}</strong>
              <small className="muted">{formatNumber(Math.round(stats.totalLitres))} L logged in total</small>
            </div>
          </section>

          {stats.economy.length >= 2 && (
            <section className="card fuel-chart">
              <header className="section-header">
                <h2>Economy per tank</h2>
                <span className="muted">{economyUnit()} · {lowerIsBetter() ? "lower" : "higher"} is better</span>
              </header>
              <LineChart label={`Fuel economy per full tank in ${economyUnit()}`}
                points={stats.economy.map((point) => ({ x: new Date(point.date).getTime(), y: toEconomy(point.per100), label: formatDate(point.date) }))}
                format={(value) => `${value.toFixed(1)} ${economyUnit()}`} />
            </section>
          )}

          <section className="fuel-list-section">
            <header className="section-header">
              <h2>Fill-ups</h2>
              {addButton}
            </header>
            <ul className="fuel-list stagger">
              {log.entries.map((entry, index) => {
                const economy = economyById.get(entry.id);
                return (
                  <li key={entry.id} className="fuel-row card" style={{ "--i": Math.min(index, 12) } as CSSProperties}>
                    <span className="fuel-row-icon"><Icon name="fuel" size={18} /></span>
                    <span className="fuel-row-main">
                      <strong>
                        {formatNumber(entry.litres)} L
                        {entry.cost > 0 && <span className="muted"> · {formatCurrency(entry.cost)}</span>}
                        {!entry.fullTank && <span className="chip">Partial</span>}
                      </strong>
                      <small className="muted">
                        {formatDate(entry.date)} · {formatMileage(entry.mileage)}{entry.station ? ` · ${entry.station}` : ""}
                      </small>
                    </span>
                    {economy !== undefined && <span className="fuel-row-economy">{economyText(economy)} <small>{economyUnit()}</small></span>}
                    <span className="fuel-row-actions">
                      <button type="button" className="btn btn-ghost btn-icon btn-sm" aria-label="Edit fill-up" onClick={() => setEditing(entry)}>
                        <Icon name="pencil" size={15} />
                      </button>
                      <button type="button" className="btn btn-ghost btn-icon btn-sm danger-text" aria-label="Delete fill-up" onClick={() => void remove(entry)}>
                        <Icon name="trash" size={15} />
                      </button>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}

      {editing && (
        <FuelFormDialog vehicle={vehicle} garage={garage} log={log} entry={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}

// How the last tank compares with the average, ignoring differences too small to show.
function Comparison({ latest, average }: { latest: number; average: number }) {
  const difference = toEconomy(latest) - toEconomy(average);
  const better = latest < average;
  if (Math.abs(latest - average) < 0.1) return <small className="muted">About average</small>;
  return (
    <small className={better ? "tone-text-good" : "tone-text-warning"}>
      {Math.abs(difference).toFixed(1)} {economyUnit()} {better ? "better" : "worse"} than average
    </small>
  );
}
