// What the Releases pages ask the engine: its /console/releases (its packages.py).
import type { Refused, Service } from "@console/contract";
import { refusal } from "@console/contract/fresh";
import { going, type Run, type Values } from "@console/jobs";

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
  /** The wave that would take it, 1 being the next, and 0 the one going now; null when none would, or nobody can say. */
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

/** The job that releases everything that is due on one approval. With it a wave is all of that, and
 *  what the engine numbers are the tiers it goes in. */
const WHOLE = "wave.start";
export const whole = ({ jobs }: Pick<Packages, "jobs">) => jobs.includes(WHOLE);

export const pageOf = (name: string) => `/releases/${encodeURIComponent(name)}`;

/** How the person's last approval of a wave in the console went (the engine's consents.py). */
export type Approval = {
  /** The state GitHub sent back, used up by now: it says which press this came of. */
  round: string;
  /** The wave's id, without its kind. */
  wave: string;
  /** Its run on GitHub. */
  url: string;
  /** Seconds since 1970. */
  at: number;
  state: "approving" | "approved" | "refused" | "unknown";
  /** Why, in words. */
  said: string;
  /** Who they are on GitHub. */
  login: string;
  /** What they authorised at GitHub may still stand. */
  standing: boolean;
  /** GitHub's own record of who decided on the run. */
  record: { login: string; state: string; comment: string }[];
};
/** `problem` is why what GitHub sent now came to nothing, or its answer was lost: `last` may then be
 *  an earlier one, or this one all the same, which its `round` says. */
export type Approvals = { last: Approval | null; problem?: Refused };

export const clientOf = ({ get, post }: Service) => {
  const last = () => get<Approvals>("/approval");
  return {
    all: () => get<Packages>(""),
    last,
    /** Gives the engine what GitHub sent the person back with. It can be used once. */
    approve: (sent: { code: string; state: string }) =>
      post<Approvals>("/approval", sent).catch(async (e) => ({ ...(await last()), problem: refusal(e) })),
  };
};

/** The packages with those of a wave that goes, or waits for its approval, in wave 0, and the waves
 *  after it counted from there. The engine's forecast doesn't know of a wave under way: until it is
 *  out, a package of it is still in the next one. One left out of the wave stays in the forecast. */
export function besideCurrent(packages: Package[], runs: Run[] = []): Package[] {
  const current = new Map(
    runs
      .filter((r) => r.kind === "wave" && going(r))
      .flatMap((r) => r.steps.filter((s) => s.state !== "stopped" && s.state !== "failed"))
      .map((s) => s.name.split(" ") as [string, string]),
  );
  // What waits in one whose new version is out came later than the wave.
  const taken = (p: Package) => p.waits.length > 0 && current.has(p.name) && current.get(p.name) !== p.version;
  // The engine's own numbers, its limit on a wave's size included.
  if (!packages.some(taken)) return packages;
  const by = new Map(packages.map((p) => [p.name, p]));
  // `after` holds all that must go first, however far down.
  const left = (p: Package): number =>
    1 +
    Math.max(
      0,
      ...p.after
        .flatMap((name) => by.get(name) ?? [])
        .filter((it) => !taken(it))
        .map(left),
    );
  return packages.map((p) => ({ ...p, wave: taken(p) ? 0 : p.wave && left(p) }));
}

/** It changes without a run of the console: a release publishes by itself. */
export const moves = ({ packages, problem }: Packages) =>
  !!problem || packages.some((p) => p.published.some((it) => it.state === "running"));

export const WENT = { running: "is running", done: "is done", failed: "failed" };

const several = new Intl.ListFormat("en-GB");
export const listed = (names: string[]) => several.format(names);
export const count = (n: number) => `${n} change${n === 1 ? "" : "s"} wait${n === 1 ? "s" : ""}`;

/** When a package with something to release goes, in words. */
export function goes({ by_hand, wave, after }: Package, { problem, jobs }: Pick<Packages, "problem" | "jobs">): string {
  if (by_hand) return "Released by hand";
  if (wave === 0) return "Goes in the current wave";
  if (wave && whole({ jobs }))
    return `Goes in the next wave, in tier ${wave}${after.length ? `, after ${listed(after)}` : ""}`;
  if (wave === 1) return "Goes in the next wave";
  if (wave) return `Goes in wave ${wave}${after.length ? `, after ${listed(after)}` : ""}`;
  if (problem) return "Nobody can say which wave yet";
  return `Goes in no wave: it comes after ${listed(after)}, and packages there wait for each other`;
}
