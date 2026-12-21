import { useEffect, useState } from "react";

// Every screen in the app, addressed by the URL hash so Back/Forward and bookmarks work.
export type VehicleTab = "overview" | "history" | "fuel" | "documents" | "details";
export const vehicleTabs: VehicleTab[] = ["overview", "history", "fuel", "documents", "details"];

export type Route =
  | { name: "garage" }
  | { name: "vehicle"; id: string; tab: VehicleTab }
  | { name: "insights" }
  | { name: "sharing" }
  | { name: "documents" }
  | { name: "profile" }
  | { name: "settings" };

// Hashes used by older versions of the app still open the right page.
const legacyNames: Record<string, Route["name"]> = { "manage-garage": "sharing", garage: "garage" };

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  const [first = "", second, third] = parts;
  if (first === "vehicle" && second) {
    const tab = vehicleTabs.includes(third as VehicleTab) ? third as VehicleTab : "overview";
    return { name: "vehicle", id: second, tab };
  }
  const name = legacyNames[first] ?? first;
  if (name === "insights" || name === "sharing" || name === "documents" || name === "profile" || name === "settings") {
    return { name };
  }
  return { name: "garage" };
}

export function routeHref(route: Route) {
  if (route.name === "garage") return "#/";
  if (route.name === "vehicle") return `#/vehicle/${encodeURIComponent(route.id)}${route.tab === "overview" ? "" : `/${route.tab}`}`;
  return `#/${route.name}`;
}

export function navigate(route: Route, { replace = false } = {}) {
  const href = routeHref(route);
  if (replace) window.history.replaceState(null, "", href);
  else if (window.location.hash !== href) window.location.hash = href;
  if (replace) window.dispatchEvent(new HashChangeEvent("hashchange"));
}

// The current route, kept in sync with the address bar.
export function useRoute() {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const update = () => {
      setRoute(parseRoute(window.location.hash));
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  return route;
}

// A stable string for a route's page, ignoring the tab. Used to reset scroll on page changes.
export function pageKey(route: Route) {
  return route.name === "vehicle" ? `vehicle:${route.id}` : route.name;
}
