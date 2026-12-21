import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import type { Vehicle } from "../data/types";
import { vehicleTitle } from "../data/types";
import Icon from "../components/Icon";
import type { IconName } from "../components/Icon";
import { vehicleTypeIcon } from "../components/vehicleTypeIcon";
import { usePreferences } from "../lib/preferences";
import { navigate } from "./router";
import type { Route } from "./router";
import "./command-palette.css";

type Command = {
  id: string;
  group: "Vehicles" | "Go to" | "Actions";
  label: string;
  hint?: string;
  icon: IconName;
  // Extra words that should match the search, e.g. a registration.
  keywords?: string;
  run: () => void;
};

type Props = {
  vehicles: Vehicle[];
  theme: "dark" | "bright";
  onClose: () => void;
  onAddVehicle: () => void;
  onToggleTheme: () => void;
};

const pages: { label: string; icon: IconName; route: Route; keywords: string }[] = [
  { label: "My garage", icon: "home", route: { name: "garage" }, keywords: "home dashboard reminders" },
  { label: "Insights", icon: "chart", route: { name: "insights" }, keywords: "spending costs money" },
  { label: "Sharing & invites", icon: "users", route: { name: "sharing" }, keywords: "share invite copy buyer" },
  { label: "My documents", icon: "file", route: { name: "documents" }, keywords: "licence insurance personal" },
  { label: "Profile", icon: "user", route: { name: "profile" }, keywords: "name photo account" },
  { label: "Settings", icon: "cog", route: { name: "settings" }, keywords: "theme appearance shortcuts preferences units miles features customise" },
];

// Quick search over vehicles, pages and actions (Ctrl/⌘ + K).
export default function CommandPalette({ vehicles, theme, onClose, onAddVehicle, onToggleTheme }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const prefs = usePreferences();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const commands = useMemo<Command[]>(() => {
    // Pages switched off in Settings aren't offered.
    const hidden: Partial<Record<Route["name"], boolean>> = {
      insights: !prefs.insights, documents: !prefs.personalDocuments, sharing: !prefs.sharing,
    };
    const go = (route: Route) => () => navigate(route);
    return [
      ...vehicles.map((vehicle) => ({
        id: `vehicle-${vehicle.id}`, group: "Vehicles" as const, label: vehicleTitle(vehicle),
        hint: vehicle.registration || String(vehicle.year || ""), icon: vehicleTypeIcon[vehicle.type],
        keywords: `${vehicle.registration} ${vehicle.colour} ${vehicle.type}`,
        run: go({ name: "vehicle", id: vehicle.id, tab: "overview" }),
      })),
      ...pages.filter((page) => !hidden[page.route.name]).map((page) => ({
        id: `page-${page.route.name}`, group: "Go to" as const, label: page.label, icon: page.icon,
        keywords: page.keywords, run: go(page.route),
      })),
      { id: "add", group: "Actions", label: "Add a vehicle", hint: prefs.shortcuts ? "N" : undefined, icon: "plus", keywords: "new car motorcycle", run: onAddVehicle },
      ...vehicles.map((vehicle) => ({
        id: `log-${vehicle.id}`, group: "Actions" as const, label: `Service history · ${vehicleTitle(vehicle)}`,
        icon: "wrench" as IconName, keywords: `log service repair ${vehicle.registration}`,
        run: go({ name: "vehicle", id: vehicle.id, tab: "history" }),
      })),
      {
        id: "theme", group: "Actions", label: theme === "dark" ? "Switch to light mode" : "Switch to dark mode",
        icon: theme === "dark" ? "sun" : "moon", keywords: "theme appearance dark light", run: onToggleTheme,
      },
    ];
  }, [vehicles, theme, prefs, onAddVehicle, onToggleTheme]);

  // Every word typed must appear somewhere in the label, hint or keywords.
  const results = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = commands.filter((command) => {
      const text = `${command.label} ${command.hint ?? ""} ${command.keywords ?? ""}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
    // With no search, keep the list short: vehicles, pages and the main actions.
    return words.length ? matches : matches.filter((command) => !command.id.startsWith("log-"));
  }, [commands, query]);

  const selected = Math.min(active, Math.max(results.length - 1, 0));

  // Keep the highlighted row in view while moving with the arrow keys.
  useEffect(() => {
    list.current?.querySelector(`[data-index="${selected}"]`)?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  function run(command: Command | undefined) {
    if (!command) return;
    onClose();
    command.run();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((selected + 1) % Math.max(results.length, 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((selected - 1 + results.length) % Math.max(results.length, 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      run(results[selected]);
    }
  }

  let lastGroup = "";
  return (
    <dialog ref={dialog} className="palette" aria-label="Quick search"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="palette-body">
        <label className="palette-search">
          <Icon name="search" />
          <input value={query} onChange={(event) => { setQuery(event.target.value); setActive(0); }} onKeyDown={onKeyDown}
            placeholder="Search vehicles, pages and actions…" aria-label="Search" autoComplete="off" spellCheck={false}
            role="combobox" aria-expanded="true" aria-controls="palette-results"
            aria-activedescendant={results[selected] ? `palette-${results[selected].id}` : undefined} autoFocus />
          <kbd>Esc</kbd>
        </label>
        <ul className="palette-results" id="palette-results" role="listbox" ref={list}>
          {results.map((command, index) => {
            const heading = command.group !== lastGroup ? command.group : null;
            lastGroup = command.group;
            return (
              <li key={command.id} role="presentation">
                {heading && <span className="palette-group">{heading}</span>}
                <button type="button" id={`palette-${command.id}`} role="option" aria-selected={index === selected}
                  data-index={index} className="palette-item" tabIndex={-1}
                  onMouseMove={() => index !== selected && setActive(index)} onClick={() => run(command)}>
                  <span className="palette-icon"><Icon name={command.icon} size={17} /></span>
                  <span className="palette-label">{command.label}</span>
                  {command.hint && <span className="palette-hint">{command.hint}</span>}
                </button>
              </li>
            );
          })}
          {!results.length && <li className="palette-empty">Nothing matches “{query}”.</li>}
        </ul>
        <footer className="palette-footer">
          <span><kbd>↑</kbd><kbd>↓</kbd> to move</span>
          <span><kbd>Enter</kbd> to open</span>
        </footer>
      </div>
    </dialog>
  );
}
