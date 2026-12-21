// Exports for a vehicle: a CSV of its service history and a printable history report.
import { saveBlob } from "../../data/backend";
import type { Vehicle } from "../../data/types";
import { vehicleTitle } from "../../data/types";
import { spending, testName } from "../../data/insights";
import { getPreferences } from "../../lib/preferences";
import { distanceUnit, fromKm } from "../../lib/units";
import { formatCurrency, formatDate, formatMileage } from "../../lib/format";

function fileBase(vehicle: Vehicle) {
  return (vehicle.registration || vehicleTitle(vehicle)).replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "") || "vehicle";
}

// Quotes a CSV cell and defuses values that spreadsheets would treat as formulas.
function csvCell(value: string | number) {
  let text = String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function downloadHistoryCsv(vehicle: Vehicle) {
  const rows = [
    ["Date", "Type", "Work", `Mileage (${distanceUnit()})`, `Cost (${getPreferences().currency})`, "Garage", "Notes"],
    ...[...vehicle.serviceRecords].sort((a, b) => a.date.localeCompare(b.date)).map((record) => [
      record.date, record.kind ?? "Service", record.description, fromKm(record.mileage), record.cost.toFixed(2),
      record.garage ?? "", record.notes ?? "",
    ]),
  ];
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  // The byte-order mark helps Excel open accented characters correctly.
  saveBlob(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }), `${fileBase(vehicle)}-service-history.csv`);
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]!));

// Opens a clean, printable report (good for selling the vehicle) and starts printing.
export function printVehicleReport(vehicle: Vehicle) {
  const money = spending([vehicle]);
  const test = testName(vehicle);
  const details: [string, string][] = ([
    ["Registration", vehicle.registration], ["Year", vehicle.year], ["Colour", vehicle.colour],
    ["Fuel", vehicle.fuelType], ["Transmission", vehicle.transmission], ["Engine", vehicle.engineSizeCc && `${vehicle.engineSizeCc} cc`],
    ["VIN", vehicle.vin], ["Odometer", formatMileage(vehicle.mileage)],
    ["Motor tax expiry", formatDate(vehicle.taxExpiry)], [test ? `${test} expiry` : "", test ? formatDate(vehicle.testExpiry) : ""],
  ] as [string, string][]).filter(([label, value]) => label && value);

  const records = [...vehicle.serviceRecords].sort((a, b) => b.date.localeCompare(a.date));
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${escapeHtml(vehicleTitle(vehicle))} – service history</title>
<style>
  body { font: 13px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; color: #15202a; margin: 32px; }
  h1 { font-size: 24px; margin: 0 0 4px; } h2 { font-size: 15px; margin: 28px 0 10px; }
  .muted { color: #687886; } .brand { font-weight: 800; letter-spacing: -.02em; }
  header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #15202a; padding-bottom: 12px; }
  dl { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px 24px; margin: 0; }
  dt { color: #687886; font-size: 11px; text-transform: uppercase; letter-spacing: .06em; } dd { margin: 0; font-weight: 600; }
  .totals { display: flex; gap: 32px; } .totals strong { display: block; font-size: 18px; }
  table { width: 100%; border-collapse: collapse; } th, td { text-align: left; padding: 8px 6px; border-bottom: 1px solid #e0e6eb; vertical-align: top; }
  th { font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: #687886; } td.num { text-align: right; white-space: nowrap; }
  footer { margin-top: 32px; font-size: 11px; color: #687886; }
</style></head><body>
<header><div><h1>${escapeHtml(vehicleTitle(vehicle))}</h1><div class="muted">Vehicle history report</div></div>
<div class="brand">MotoTrack</div></header>
<h2>Vehicle</h2><dl>${details.map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl>
<h2>Summary</h2><div class="totals">
  <div><span class="muted">Records</span><strong>${money.recordCount}</strong></div>
  <div><span class="muted">Services</span><strong>${money.services}</strong></div>
  <div><span class="muted">Repairs</span><strong>${money.repairs}</strong></div>
  <div><span class="muted">Total spent</span><strong>${escapeHtml(formatCurrency(money.total))}</strong></div>
</div>
<h2>Service history</h2>
${records.length ? `<table><thead><tr><th>Date</th><th>Type</th><th>Work carried out</th><th>Garage</th><th class="num">Mileage</th><th class="num">Cost</th></tr></thead><tbody>
${records.map((record) => `<tr><td>${escapeHtml(formatDate(record.date))}</td><td>${escapeHtml(record.kind ?? "Service")}</td>
<td>${escapeHtml(record.description)}${record.notes ? `<div class="muted">${escapeHtml(record.notes)}</div>` : ""}</td>
<td>${escapeHtml(record.garage || "—")}</td><td class="num">${escapeHtml(formatMileage(record.mileage))}</td>
<td class="num">${record.cost ? escapeHtml(formatCurrency(record.cost)) : "—"}</td></tr>`).join("")}
</tbody></table>` : `<p class="muted">No service records yet.</p>`}
<footer>Generated by MotoTrack on ${escapeHtml(formatDate(new Date().toISOString()))}. Details are as recorded by the owner.</footer>
<script>window.onload = () => { window.print(); };</script>
</body></html>`;

  const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  const opened = window.open(url, "_blank");
  if (!opened) saveBlob(new Blob([html], { type: "text/html" }), `${fileBase(vehicle)}-history-report.html`);
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
