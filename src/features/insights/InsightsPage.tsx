import { useMemo, useState } from "react";
import type { Vehicle } from "../../data/types";
import { vehicleTitle } from "../../data/types";
import { spending } from "../../data/insights";
import { formatCurrency, formatMileage, formatNumber } from "../../lib/format";
import { distanceUnit, perDistance } from "../../lib/units";
import { usePreferences } from "../../lib/preferences";
import Icon from "../../components/Icon";
import EmptyState from "../../components/EmptyState";
import BarChart from "../../components/charts/BarChart";
import { routeHref } from "../../app/router";
import { useGarageFuel } from "./useGarageFuel";
import "./insights.css";

// Garage-wide running costs: totals, monthly spending and a per-vehicle breakdown.
export default function InsightsPage({ vehicles }: { vehicles: Vehicle[] }) {
  const prefs = usePreferences();
  const [vehicleId, setVehicleId] = useState("all");
  const scope = vehicleId === "all" ? vehicles : vehicles.filter((vehicle) => vehicle.id === vehicleId);
  const fuel = useGarageFuel(prefs.fuel ? vehicles : []);
  const money = useMemo(() => spending(scope, 12, fuel), [scope, fuel]);

  // Per-vehicle totals (servicing, repairs and fuel), largest first, for the breakdown bars.
  const perVehicle = useMemo(() => vehicles
    .map((vehicle) => ({ vehicle, total: spending([vehicle], 12, fuel).total }))
    .sort((a, b) => b.total - a.total), [vehicles, fuel]);
  const top = Math.max(...perVehicle.map((entry) => entry.total), 1);

  // Where the money goes: the jobs that cost the most in total.
  const topWork = useMemo(() => {
    const totals = new Map<string, { total: number; count: number }>();
    for (const vehicle of scope) {
      for (const record of vehicle.serviceRecords) {
        const key = record.kind === "Repair" ? "Repairs" : "Servicing";
        const entry = totals.get(key) ?? { total: 0, count: 0 };
        totals.set(key, { total: entry.total + record.cost, count: entry.count + 1 });
      }
    }
    if (money.fillCount) totals.set("Fuel", { total: money.fuel, count: money.fillCount });
    return [...totals.entries()];
  }, [scope, money.fuel, money.fillCount]);

  if (!vehicles.length) {
    return (
      <div className="page">
        <EmptyState icon="chart" title="No insights yet" text="Add a vehicle and log some work to see your running costs."
          action={<a className="btn btn-primary" href="#/">Go to my garage</a>} />
      </div>
    );
  }

  return (
    <div className="page insights-page">
      <header className="page-header animate-in">
        <div>
          <span className="eyebrow">Running costs</span>
          <h1>Insights</h1>
        </div>
        <label className="field insights-scope">
          <span className="visually-hidden">Vehicle</span>
          <select value={vehicleId} onChange={(event) => setVehicleId(event.target.value)}>
            <option value="all">All vehicles</option>
            {vehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicleTitle(vehicle)}</option>)}
          </select>
        </label>
      </header>

      <section className="kpi-grid stagger">
        {[
          { label: "This year", value: formatCurrency(money.thisYear, true), icon: "calendar" as const },
          { label: "Last 12 months", value: formatCurrency(money.last12Months, true), icon: "clock" as const },
          { label: "All time", value: formatCurrency(money.total, true), icon: "euro" as const },
          { label: `Cost per ${distanceUnit()}`, value: money.costPerKm !== null ? formatCurrency(perDistance(money.costPerKm)) : "—", icon: "gauge" as const },
        ].map((kpi, index) => (
          <div key={kpi.label} className="kpi card" style={{ ["--i" as string]: index }}>
            <span className="kpi-icon"><Icon name={kpi.icon} /></span>
            <small className="muted">{kpi.label}</small>
            <strong>{kpi.value}</strong>
          </div>
        ))}
      </section>

      <div className="insights-grid">
        <section className="card card-pad insights-monthly">
          <header className="section-header">
            <h2>Monthly spending</h2>
            <span className="muted">
              {money.fillCount ? "Servicing, repairs and fuel" : `${formatNumber(money.recordCount)} records · avg ${formatCurrency(money.averagePerRecord, true)}`}
            </span>
          </header>
          {money.total > 0
            ? <BarChart label="Spending per month" height={220} format={(value) => formatCurrency(value, true)}
                data={money.months.map((month) => ({ key: month.key, label: month.label, value: month.total }))} />
            : <p className="muted">Costs you add to {prefs.fuel ? "services, repairs and fill-ups" : "services and repairs"} will appear here.</p>}
        </section>

        <section className="card card-pad">
          <header className="section-header"><h2>Breakdown</h2></header>
          <ul className="breakdown">
            {topWork.length ? topWork.map(([label, entry]) => (
              <li key={label}>
                <span className={`breakdown-dot ${label === "Repairs" ? "is-repair" : label === "Fuel" ? "is-fuel" : ""}`} />
                <span>{label}<small className="muted"> · {entry.count}</small></span>
                <strong>{formatCurrency(entry.total, true)}</strong>
              </li>
            )) : <li className="muted">Nothing logged yet.</li>}
          </ul>
        </section>

        {vehicleId === "all" && vehicles.length > 1 && (
          <section className="card card-pad insights-vehicles">
            <header className="section-header"><h2>By vehicle</h2></header>
            <ul className="vehicle-costs">
              {perVehicle.map(({ vehicle, total }) => (
                <li key={vehicle.id}>
                  <a href={routeHref({ name: "vehicle", id: vehicle.id, tab: "overview" })}>
                    <span className="vehicle-cost-name">
                      <strong>{vehicleTitle(vehicle)}</strong>
                      <small className="muted">{formatMileage(vehicle.mileage)}</small>
                    </span>
                    <span className="vehicle-cost-bar"><span style={{ width: `${(total / top) * 100}%` }} /></span>
                    <strong>{formatCurrency(total, true)}</strong>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
