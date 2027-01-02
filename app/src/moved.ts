/** Maintenance became Jobs: where an old address of it leads now, for the engine's redirects and links kept. */
export function moved(path: string, query: string): string | undefined {
  if (path !== "/maintenance") return;
  const was = new URLSearchParams(query);
  if (was.get("tab") === "danger")
    return `/jobs?tab=start&job=${was.get("action") === "freeze" ? "freeze.start" : "window.open"}`;
  return was.has("tab") ? "/jobs?tab=runs" : "/jobs";
}
