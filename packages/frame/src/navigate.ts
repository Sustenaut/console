// The app's own addresses, without a page load: a plain link inside the app changes the
// page in place; any other link (another site, a new tab, a modifier key) is the browser's.
import { useEffect, useState } from "react";

const CHANGED = "frame:navigated";

export function navigate(to: string): void {
  history.pushState(null, "", to);
  dispatchEvent(new Event(CHANGED));
}

/** Changes the query alone, in place: Back then leaves the page, whatever was chosen on it. */
export function setQuery(query: string): void {
  history.replaceState(null, "", `${location.pathname}${query && `?${query}`}`);
  dispatchEvent(new Event(CHANGED));
}

export type Addresses = {
  /** Where an address that was given up leads now, if this is one. */
  moved?: (path: string, query: string) => string | undefined;
  /** What addresses begin with that are on this site and yet no page of the app: signing out. */
  outside?: string[];
};

const shown = () => location.pathname + location.search;
const opened = (moved: Addresses["moved"]) => {
  const to = moved?.(location.pathname, location.search);
  if (to) history.replaceState(null, "", to);
  return shown();
};

/** The path and query shown, kept up to date with links, Back and Forward. `outside` is the app's
 *  constant, read once. */
export function useAddress({ moved, outside = [] }: Addresses): { path: string; query: string } {
  const [address, setAddress] = useState(() => opened(moved));
  useEffect(() => {
    const changed = () => setAddress(shown());
    const follow = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element).closest("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target || link.origin !== location.origin) return;
      // The skip link stays on the page.
      if (link.hash || outside.some((start) => link.pathname.startsWith(start))) return;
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
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [path, query = ""] = address.split(/\?(.*)/s, 2);
  return { path, query };
}
