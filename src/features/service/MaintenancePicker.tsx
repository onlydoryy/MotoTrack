import { useState } from "react";
import type { VehicleType } from "../../data/types";
import { maintenanceGroups } from "../../data/maintenance";
import Icon from "../../components/Icon";

type Props = { type: VehicleType; selected: string[]; onChange: (items: string[]) => void };

// Searchable checklist of common jobs, grouped by area. Selected jobs show as removable chips.
export default function MaintenancePicker({ type, selected, onChange }: Props) {
  const groups = maintenanceGroups(type);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string[]>(() => groups.slice(0, 1).map((group) => group.title));
  const [custom, setCustom] = useState("");
  const search = query.trim().toLowerCase();

  const toggle = (item: string) => onChange(selected.includes(item) ? selected.filter((entry) => entry !== item) : [...selected, item]);

  function addCustom() {
    const item = custom.trim();
    if (item && !selected.some((entry) => entry.toLowerCase() === item.toLowerCase())) onChange([...selected, item]);
    setCustom("");
  }

  const visibleGroups = groups
    .map((group) => ({ ...group, items: group.items.filter((item) => item.toLowerCase().includes(search)) }))
    .filter((group) => group.items.length);

  return (
    <div className="maintenance-picker">
      {selected.length > 0 && (
        <div className="selected-jobs" aria-label="Selected work">
          {selected.map((item) => (
            <button key={item} type="button" className="chip tone-brand job-chip" onClick={() => toggle(item)} aria-label={`Remove ${item}`}>
              {item} <Icon name="close" size={12} />
            </button>
          ))}
        </div>
      )}

      <label className="search">
        <Icon name="search" />
        <input className="input" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search jobs…" aria-label="Search maintenance jobs" />
      </label>

      <div className="job-groups">
        {visibleGroups.map((group) => {
          const isOpen = search !== "" || open.includes(group.title);
          const count = group.items.filter((item) => selected.includes(item)).length;
          return (
            <div key={group.title} className={`job-group ${isOpen ? "is-open" : ""}`}>
              <button type="button" className="job-group-toggle" aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? open.filter((title) => title !== group.title) : [...open, group.title])}>
                <Icon name="chevronRight" className="disclosure-icon" size={16} />
                <span>{group.title}</span>
                {count > 0 && <span className="chip tone-brand">{count}</span>}
              </button>
              {isOpen && (
                <div className="job-options">
                  {group.items.map((item) => (
                    <label key={item} className={`job-option ${selected.includes(item) ? "is-checked" : ""}`}>
                      <input type="checkbox" checked={selected.includes(item)} onChange={() => toggle(item)} />
                      <span className="job-check"><Icon name="check" size={13} /></span>
                      {item}
                    </label>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        {!visibleGroups.length && <p className="muted">No preset matches “{query}”. Add it as your own job below.</p>}
      </div>

      <div className="custom-job">
        <input className="input" value={custom} onChange={(event) => setCustom(event.target.value)} placeholder="Add another job…" maxLength={80}
          onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addCustom(); } }} aria-label="Add your own job" />
        <button type="button" className="btn" onClick={addCustom} disabled={!custom.trim()}><Icon name="plus" /> Add</button>
      </div>
    </div>
  );
}
