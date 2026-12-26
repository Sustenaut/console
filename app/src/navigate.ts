// The console's own addresses, without a page load: a plain link inside the console changes the
// page in place; any other link (another site, a new tab, a modifier key) is the browser's.
import { useEffect, useState } from "react";

const CHANGED = "console:navigated";

export function navigate(to: string): void {
  history.pushState(null, "", to);
  dispatchEvent(new Event(CHANGED));
}

/** Changes the query alone, in place: Back then leaves the page, whatever was chosen on it. */
export function setQuery(query: string): void {
  history.replaceState(null, "", `${location.pathname}${query && `?${query}`}`);
  dispatchEvent(new Event(CHANGED));
}

/** Maintenance became Jobs: where an old address of it leads now, for the engine's redirects and links kept. */
function moved(): string | undefined {
  if (location.pathname !== "/maintenance") return;
  const was = new URLSearchParams(location.search);
  if (was.get("tab") === "danger")
    return `/jobs?tab=start&job=${was.get("action") === "freeze" ? "freeze.start" : "window.open"}`;
  return was.has("tab") ? "/jobs?tab=runs" : "/jobs";
}

const shown = () => location.pathname + location.search;
const opened = () => {
  const to = moved();
  if (to) history.replaceState(null, "", to);
  return shown();
};

/** The path and query shown, kept up to date with links, Back and Forward. */
export function useAddress(): { path: string; query: string } {
  const [address, setAddress] = useState(opened);
  useEffect(() => {
    const changed = () => setAddress(shown());
    const follow = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element).closest("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target || link.origin !== location.origin) return;
      // The skip link stays on the page; the proxy's paths (sign out) are not the console's.
      if (link.hash || link.pathname.startsWith("/oauth2/")) return;
      e.preventDefault();
      const to = link.pathname + link.search;
      if (to !== shown()) navigate(to);
    };
    addEventListener("popstate", changed);
    addEventListener(CHANGED, changed);
    document.addEventListener("click", follow);
    return () => {
      removeEventListener("popstate", changed);
      removeEventListener(CHANGED, changed);
      document.removeEventListener("click", follow);
    };
  }, []);
  const [path, query = ""] = address.split(/\?(.*)/s, 2);
  return { path, query };
}
