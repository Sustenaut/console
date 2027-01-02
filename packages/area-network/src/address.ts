// A view of the network as the page's address: /network?centre=ID&mode=around&layout=radial&selected=ID.
// Moving the centre is a new page, so Back goes to the one before; picking a node or a layout is
// written in place.
import { LAYOUTS, type LayoutName, type Mode } from "@sustenaut/pgraph";

export type Shown = { centre: string | null; mode: Mode; layout: LayoutName; selected: string | null };

export function read(query: string): Shown {
  const q = new URLSearchParams(query);
  const layout = q.get("layout") as LayoutName | null;
  return {
    centre: q.get("centre") || null,
    mode: q.get("mode") === "around" ? "around" : "inside",
    layout: layout && LAYOUTS.includes(layout) ? layout : "layered",
    selected: q.get("selected") || null,
  };
}

export function write({ centre, mode, layout, selected }: Shown): string {
  const q = new URLSearchParams();
  if (centre) q.set("centre", centre);
  if (centre && mode === "around") q.set("mode", mode);
  if (layout !== "layered") q.set("layout", layout);
  if (selected) q.set("selected", selected);
  return q.toString();
}
