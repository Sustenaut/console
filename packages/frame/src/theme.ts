// Light or dark. The app follows the device until the person says otherwise with the switch
// beside the bell; that is kept in their browser, as the server keeps nothing. The
// colours are the theme's own: the app's build writes them for `data-theme`.
import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";

// Named for the app this began in, as in sidebar.ts.
const KEY = "console.theme";
const CHANGED = "console:theme";
const device = () => window.matchMedia?.("(prefers-color-scheme: dark)");
const devices = (): Theme => (device()?.matches ? "dark" : "light");
const chosen = () => document.documentElement.dataset.theme as Theme | undefined;

/** For a script of its own in the page's head, before anything is drawn, so it never shows in the other one first. */
export function applyKept(): void {
  try {
    const kept = localStorage.getItem(KEY);
    if (kept === "light" || kept === "dark") document.documentElement.dataset.theme = kept;
  } catch {
    // storage switched off in this browser: the device decides
  }
}

function set(theme: Theme): void {
  // Back to what the device says: follow it again, rather than hold on to it when it changes.
  const own = theme === devices() ? undefined : theme;
  if (own) document.documentElement.dataset.theme = own;
  else delete document.documentElement.dataset.theme;
  try {
    if (own) localStorage.setItem(KEY, own);
    else localStorage.removeItem(KEY);
  } catch {
    // as above: it is only not remembered
  }
  dispatchEvent(new Event(CHANGED));
}

function watch(changed: () => void): () => void {
  const query = device();
  query?.addEventListener("change", changed);
  addEventListener(CHANGED, changed);
  return () => {
    query?.removeEventListener("change", changed);
    removeEventListener(CHANGED, changed);
  };
}

export function useTheme(): { dark: boolean; toggle: () => void } {
  const dark = useSyncExternalStore(watch, () => (chosen() ?? devices()) === "dark");
  return { dark, toggle: () => set(dark ? "light" : "dark") };
}
