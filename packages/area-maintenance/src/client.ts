// What the maintenance pages ask the engine, as paths below its /console/maintenance. A button's
// answer is the page's data after it.
import type { Service } from "@console/contract";
import type { FleetRuns, Freezes, Piece, Terms } from "./types";

export const clientOf = ({ get, post }: Service) => ({
  /** The freezes and the admin windows: one of them is current at most. */
  freezes: () => get<Freezes>("/freezes"),
  freeze: (terms: Terms) => post<Freezes>("/freezes", terms),
  window: (terms: Terms) => post<Freezes>("/windows", terms),
  end: ({ kind, ref, end }: Piece) => post<Freezes>(`/${kind}s/${ref}/${end}`, {}),
  cancel: ({ kind, ref }: Piece) => post<Freezes>(`/${kind}s/${ref}/cancel`, {}),
  fleet: () => get<FleetRuns>("/fleet-runs"),
  run: (name: string) => post<FleetRuns>(`/fleet-runs/${name}/run`, {}),
});
export type Client = ReturnType<typeof clientOf>;
