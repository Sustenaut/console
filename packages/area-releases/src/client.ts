// What the Releases pages ask the engine: its /console/releases (its packages.py).
import type { Service } from "@console/contract";
import type { Values } from "@console/jobs";

export type Change = { category: string; change: string };
export type Package = {
  name: string;
  repository: string;
  /** The newest released, "" before the first. */
  version: string;
  /** The changes on main that no release has yet, oldest first. */
  waits: Change[];
  /** Those that nothing users run shows: they go with the others, and never alone. */
  internal: Change[];
  /** One of several in its repository: no wave takes it. */
  by_hand: boolean;
  /** The wave that would take it, 1 being the next; null when none would, or nobody can say. */
  wave: number | null;
  /** The packages that wait too and must go before it. */
  after: string[];
  /** How each workflow that publishes the newest version went; no `url` until GitHub has its run. */
  published: { workflow: string; version: string; state: "running" | "done" | "failed"; url: string }[];
  /** The jobs that fit it. */
  jobs: { id: string; values: Values }[];
};
/** `jobs` are the ids of those that release more than one package. */
export type Packages = { packages: Package[]; jobs: string[]; problem: string };

export const pageOf = (name: string) => `/releases/${encodeURIComponent(name)}`;
export const clientOf = ({ get }: Service) => ({ all: () => get<Packages>("") });

/** It changes without a run of the console: a release publishes by itself. */
export const moves = ({ packages, problem }: Packages) =>
  !!problem || packages.some((p) => p.published.some((it) => it.state === "running"));

export const WENT = { running: "is running", done: "is done", failed: "failed" };

const several = new Intl.ListFormat("en-GB");
export const listed = (names: string[]) => several.format(names);
export const count = (n: number) => `${n} change${n === 1 ? "" : "s"} wait${n === 1 ? "s" : ""}`;

/** When a package with something to release goes, in words. */
export function goes({ by_hand, wave, after }: Package, problem: string): string {
  if (by_hand) return "Released by hand";
  if (wave === 1) return "Goes in the next wave";
  if (wave) return `Goes in wave ${wave}${after.length ? `, after ${listed(after)}` : ""}`;
  if (problem) return "Nobody can say which wave yet";
  return `Goes in no wave: it comes after ${listed(after)}, and packages there wait for each other`;
}
