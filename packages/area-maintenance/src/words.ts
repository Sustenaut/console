// Times as the reader's own clock says them.
export const day = (at: string) =>
  new Date(at).toLocaleString([], {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
/** A step's time; a step that waits has none yet. */
export const clock = (at?: string) =>
  at && new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
