// The console's own addresses, without a page load: a plain link inside the console changes the
// page in place; any other link (another site, a new tab, a modifier key) is the browser's.
import { useEffect, useState } from "react";

const CHANGED = "console:navigated";

export function navigate(path: string): void {
  history.pushState(null, "", path);
  dispatchEvent(new Event(CHANGED));
}

/** The path shown, kept up to date with links, Back and Forward. */
export function usePath(): string {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const changed = () => setPath(location.pathname);
    const follow = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element).closest("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target || link.origin !== location.origin) return;
      // The skip link stays on the page; the proxy's paths (sign out) are not the console's.
      if (link.hash || link.pathname.startsWith("/oauth2/")) return;
      e.preventDefault();
      if (link.pathname !== location.pathname) navigate(link.pathname);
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
  return path;
}
