// What the Services pages ask the engine, as paths below its /console/services (its services.py).
import type { Service } from "@console/contract";
import type { Values } from "@console/jobs";

export type NeedState = "ready" | "missing" | "drift" | "blocked" | "unknown" | "skipped";
export type Counts = Partial<Record<NeedState, number>>;

/** A service in the list; `at` is when a unit was last looked at, "" for never. */
export type Listed = {
  repository: string;
  units: { unit: string; counts: Counts; at: string }[];
  /** Why the latest try to look at it failed. */
  failure: string;
  tried_at: string;
};

export type Need = {
  id: string;
  state: NeedState;
  /** A heal can make it; otherwise a person does. */
  heals: boolean;
  at: string;
  found: string;
  details: string[];
  /** What a person does about it. */
  fix: string;
};
export type Walk = { at: string; by: string; seconds: number; commit: string };
/** A job that fits the unit: what to start, with what, and why it can't be now. */
export type Offer = { id: string; values: Values; blocked: string };
export type Unit = { unit: string; walk: Walk; needs: Need[]; jobs: Offer[] };
export type One = Listed & { walked: Unit[] };
export type Earlier = { hash: string; at: string; by: string };

const at = (repository: string) => `/${repository}`;
export const pageOf = (repository: string) => `/services/${repository}`;

export const clientOf = ({ get }: Service) => ({
  all: () => get<{ services: Listed[]; problem: string }>(""),
  one: (repository: string) => get<One>(at(repository)),
  earlier: (repository: string, unit: string) =>
    get<{ walks: Earlier[] }>(`${at(repository)}/walks?unit=${encodeURIComponent(unit)}`).then((it) => it.walks),
  walk: (repository: string, hash: string) => get<Omit<Unit, "jobs">>(`${at(repository)}/walks/${hash}`),
});
