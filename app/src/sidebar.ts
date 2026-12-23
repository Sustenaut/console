// How the person left the sidebar, kept in their browser: the console's server keeps nothing.
import type { SidebarMode } from "@sustenaut/ui";
import { useState } from "react";

const KEY = "console.sidebar";
const phone = () => window.matchMedia?.("(max-width: 639px)").matches ?? false;

function kept(): SidebarMode {
  if (phone()) return "hidden"; // there it opens over the page
  try {
    const mode = localStorage.getItem(KEY);
    if (mode === "icons" || mode === "hidden") return mode;
  } catch {
    // storage switched off in this browser: the sidebar starts full
  }
  return "full";
}

export function useSidebar(): { mode: SidebarMode; set: (mode: SidebarMode) => void; followed: () => void } {
  const [mode, setMode] = useState(kept);
  const set = (next: SidebarMode) => {
    setMode(next);
    if (phone()) return;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // as above: it is only not remembered
    }
  };
  /** After going to a page: on a phone the sidebar covers it, so it closes. */
  const followed = () => {
    if (phone()) setMode("hidden");
  };
  return { mode, set, followed };
}
