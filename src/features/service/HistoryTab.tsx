import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import type { ServiceRecord, Vehicle } from "../../data/types";
import type { Garage } from "../../data/useGarage";
import { spending } from "../../data/insights";
import { formatCurrency, plural } from "../../lib/format";
import { usePreferences } from "../../lib/preferences";
import Icon from "../../components/Icon";
import EmptyState from "../../components/EmptyState";
import { useUi } from "../../components/ui";
import ServiceFormDialog from "./ServiceFormDialog";
import { recordItems } from "../../data/types";
import ServiceRecordCard from "./ServiceRecordCard";
import "./service.css";

type Filter = "all" | "Service" | "Repair";

// The full service and repair log, newest first, grouped by year.
export default function HistoryTab({ vehicle, garage }: { vehicle: Vehicle; garage: Garage }) {
  const ui = useUi();
  const { spending: showSpending } = usePreferences();
  // `null` = closed, "new" = adding, a record = editing it.
  const [editing, setEditing] = useState<ServiceRecord | "new" | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const money = useMemo(() => spending([vehicle]), [vehicle]);

  const groups = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const list = [...vehicle.serviceRecords]
      .filter((record) => filter === "all" || (record.kind ?? "Service") === filter)
      .filter((record) => {
        if (!words.length) return true;
        const text = [record.description, record.garage, record.notes, ...recordItems(record)].join(" ").toLowerCase();
        return words.every((word) => text.includes(word));
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.mileage - a.mileage);
    const byYear = new Map<string, ServiceRecord[]>();
    for (const record of list) {
      const year = record.date.slice(0, 4) || "Undated";
      byYear.set(year, [...(byYear.get(year) ?? []), record]);
    }
    return [...byYear.entries()];
  }, [vehicle.serviceRecords, filter, query]);

  async function remove(record: ServiceRecord) {
    const ok = await ui.confirm({
      title: "Delete this record?",
      message: `${record.description || record.kind} will be removed from the history${record.receipts?.length ? ", along with its receipt photos" : ""}.`,
      confirmLabel: "Delete record",
      danger: true,
    });
    if (!ok) return;
    if (await garage.save({ ...vehicle, serviceRecords: vehicle.serviceRecords.filter((entry) => entry.id !== record.id) })) {
      ui.toast("Record deleted.");
    }
  }

  const hasRecords = vehicle.serviceRecords.length > 0;
  let index = 0;

  return (
    <div className="history">
      <section className="history-summary card">
        <div><small className="muted">Records</small><strong>{money.recordCount}</strong></div>
        <div><small className="muted">Services</small><strong>{money.services}</strong></div>
        <div><small className="muted">Repairs</small><strong>{money.repairs}</strong></div>
        {showSpending && <div><small className="muted">Total spent</small><strong>{formatCurrency(money.total, true)}</strong></div>}
        <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
          <Icon name="plus" /> Log service or repair
        </button>
      </section>

      {hasRecords && (
        <div className="history-toolbar">
          <div className="segmented" role="group" aria-label="Show">
            {(["all", "Service", "Repair"] as const).map((option) => (
              <button key={option} type="button" aria-pressed={filter === option} onClick={() => setFilter(option)}>
                {option === "all" ? "All" : `${option}s`}
              </button>
            ))}
          </div>
          <label className="search">
            <Icon name="search" />
            <input className="input" type="search" value={query} onChange={(event) => setQuery(event.target.value)}
              placeholder="Search history…" aria-label="Search service history" />
          </label>
        </div>
      )}

      {!hasRecords ? (
        <EmptyState icon="history" title="No service history yet"
          text="Log services and repairs to build a complete history — it adds value when you sell."
          action={<button type="button" className="btn btn-primary" onClick={() => setEditing("new")}><Icon name="plus" /> Log your first service</button>} />
      ) : groups.length ? (
        groups.map(([year, records]) => (
          <section key={year} className="history-year">
            <h3 className="history-year-title">
              {year}
              <span className="muted">{plural(records.length, "record")} · {formatCurrency(records.reduce((sum, record) => sum + record.cost, 0), true)}</span>
            </h3>
            <div className="record-list stagger">
              {records.map((record) => (
                <ServiceRecordCard key={record.id} record={record} style={{ "--i": index++ } as CSSProperties}
                  onEdit={() => setEditing(record)} onDelete={() => void remove(record)} />
              ))}
            </div>
          </section>
        ))
      ) : (
        <EmptyState compact icon="search" title="Nothing matches" text="Try another search or filter." />
      )}

      {editing && (
        <ServiceFormDialog vehicle={vehicle} garage={garage} record={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}
