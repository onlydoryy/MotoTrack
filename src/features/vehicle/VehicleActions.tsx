import { useEffect, useRef, useState } from "react";
import type { Vehicle } from "../../data/types";
import { vehicleTitle } from "../../data/types";
import type { Garage } from "../../data/useGarage";
import { useBackend } from "../../data/backend";
import { usePreferences } from "../../lib/preferences";
import Icon from "../../components/Icon";
import { useUi } from "../../components/ui";
import { navigate, routeHref } from "../../app/router";
import { downloadHistoryCsv, printVehicleReport } from "./exportVehicle";

// The "More" menu on a vehicle: edit, export, print, share, delete.
export default function VehicleActions({ vehicle, garage }: { vehicle: Vehicle; garage: Garage }) {
  const backend = useBackend();
  const ui = useUi();
  const { sharing } = usePreferences();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const others = (vehicle.members ?? []).filter((member) => member.id !== backend.account.id);

  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", escape); };
  }, [open]);

  async function remove() {
    setOpen(false);
    const names = others.map((member) => member.name).join(", ");
    const ok = await ui.confirm(names ? {
      title: "Remove from your garage?",
      message: `${names} will keep ${vehicleTitle(vehicle)} and all its records. You'd need a new invitation to get it back.`,
      confirmLabel: "Remove", danger: true,
    } : {
      title: `Delete ${vehicleTitle(vehicle)}?`,
      message: "Its service history, documents and photos will be deleted permanently. This can't be undone.",
      confirmLabel: "Delete vehicle", danger: true,
    });
    if (!ok) return;
    if (await garage.remove(vehicle)) {
      ui.toast(names ? "Vehicle removed from your garage." : "Vehicle deleted.");
      navigate({ name: "garage" });
    }
  }

  return (
    <div className="menu" ref={root}>
      <button type="button" className="btn" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(!open)}>
        <Icon name="more" /> More
      </button>
      {open && (
        <div className="menu-list" role="menu">
          <a role="menuitem" href={routeHref({ name: "vehicle", id: vehicle.id, tab: "details" })} onClick={() => setOpen(false)}>
            <Icon name="pencil" /> Edit details
          </a>
          <button type="button" role="menuitem" onClick={() => { setOpen(false); printVehicleReport(vehicle); }}>
            <Icon name="printer" /> Print history report
          </button>
          <button type="button" role="menuitem" disabled={!vehicle.serviceRecords.length}
            onClick={() => { setOpen(false); downloadHistoryCsv(vehicle); }}>
            <Icon name="download" /> Export history (CSV)
          </button>
          {sharing && (
            <a role="menuitem" href={routeHref({ name: "sharing" })} onClick={() => setOpen(false)}>
              <Icon name="share" /> Share vehicle
            </a>
          )}
          <hr />
          <button type="button" role="menuitem" className="danger" onClick={() => void remove()}>
            <Icon name="trash" /> {others.length ? "Remove from my garage" : "Delete vehicle"}
          </button>
        </div>
      )}
    </div>
  );
}
