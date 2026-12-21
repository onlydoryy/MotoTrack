import { useEffect, useRef, useState } from "react";
import Icon from "../components/Icon";
import type { IconName } from "../components/Icon";
import Logo from "../components/Logo";
import Avatar from "../components/Avatar";
import { useBackend } from "../data/backend";
import { useUi } from "../components/ui";
import type { AccountState } from "../features/account/useAccount";
import { usePreferences } from "../lib/preferences";
import { routeHref } from "./router";
import type { Route } from "./router";

// Show the right shortcut key in the search button.
const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

type Props = { route: Route; account: AccountState; offerCount: number; onAdd: () => void; onSearch: () => void };

const mainNav: { name: "garage" | "insights"; label: string; icon: IconName }[] = [
  { name: "garage", label: "Garage", icon: "home" },
  { name: "insights", label: "Insights", icon: "chart" },
];

const menuLinks: { name: Route["name"]; label: string; icon: IconName }[] = [
  { name: "profile", label: "Profile", icon: "user" },
  { name: "documents", label: "My documents", icon: "file" },
  { name: "sharing", label: "Sharing & invites", icon: "share" },
  { name: "settings", label: "Settings", icon: "cog" },
];

// Sticky top bar: logo, main navigation, quick add and the account menu.
export default function AppHeader({ route, account, offerCount, onAdd, onSearch }: Props) {
  const backend = useBackend();
  const ui = useUi();
  const prefs = usePreferences();
  // Leave out sections switched off in Settings; pending invitations always stay reachable.
  const hidden: Partial<Record<Route["name"], boolean>> = {
    insights: !prefs.insights, documents: !prefs.personalDocuments, sharing: !prefs.sharing && offerCount === 0,
  };
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const active = route.name === "vehicle" ? "garage" : route.name;

  // Close the menu on outside click or Escape.
  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!menu.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        menu.current?.querySelector<HTMLButtonElement>(".account-trigger")?.focus();
      }
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function signOut() {
    setOpen(false);
    try {
      await backend.signOut();
    } catch {
      ui.toast("Could not sign out. Check your connection and try again.", "bad");
    }
  }

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <a className="header-logo" href="#/" aria-label="MotoTrack garage"><Logo /></a>

        <nav className="main-nav" aria-label="Main">
          {mainNav.filter((item) => !hidden[item.name]).map((item) => (
            <a key={item.name} href={routeHref({ name: item.name })} aria-current={active === item.name ? "page" : undefined}>
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </a>
          ))}
        </nav>

        <div className="header-actions">
          <button type="button" className="header-search" onClick={onSearch} aria-label="Quick search" title="Quick search (Ctrl K)">
            <Icon name="search" size={17} />
            <span>Search</span>
            <kbd>{isMac ? "⌘" : "Ctrl"} K</kbd>
          </button>
          <button type="button" className="btn btn-primary header-add" onClick={onAdd} title={prefs.shortcuts ? "Add vehicle (N)" : "Add vehicle"}>
            <Icon name="plus" />
            <span>Add vehicle</span>
          </button>

          <div className="account-menu" ref={menu}>
            <button type="button" className="account-trigger" aria-expanded={open} aria-haspopup="menu"
              aria-label={`Account menu for ${account.label}${offerCount ? `, ${offerCount} pending invitations` : ""}`}
              onClick={() => setOpen(!open)}>
              <Avatar url={account.avatarUrl} initials={account.initials} />
              <span className="account-name">{account.label}</span>
              {offerCount > 0 && <span className="count-badge">{offerCount}</span>}
              <Icon name="chevronDown" size={16} className={open ? "flip" : ""} />
            </button>

            {open && (
              <div className="account-dropdown" role="menu">
                <div className="account-identity">
                  <Avatar url={account.avatarUrl} initials={account.initials} size="lg" />
                  <span>
                    <strong>{account.label}</strong>
                    <small>{backend.kind === "demo" ? "Demo garage" : account.email}</small>
                  </span>
                </div>
                {menuLinks.filter((item) => !hidden[item.name]).map((item) => (
                  <a key={item.name} role="menuitem" href={routeHref({ name: item.name } as Route)}
                    aria-current={route.name === item.name ? "page" : undefined} onClick={() => setOpen(false)}>
                    <Icon name={item.icon} />
                    {item.label}
                    {item.name === "sharing" && offerCount > 0 && <span className="count-badge">{offerCount}</span>}
                  </a>
                ))}
                <button type="button" role="menuitem" onClick={() => void account.setTheme(account.theme === "dark" ? "bright" : "dark")}>
                  <Icon name={account.theme === "dark" ? "sun" : "moon"} />
                  {account.theme === "dark" ? "Light appearance" : "Dark appearance"}
                </button>
                <button type="button" role="menuitem" className="menu-signout" onClick={() => void signOut()}>
                  <Icon name="logOut" />
                  {backend.kind === "demo" ? "Exit demo" : "Sign out"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
