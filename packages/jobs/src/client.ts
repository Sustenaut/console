// What the pages ask the engine about jobs, as paths below its /console/jobs (its catalogue.py).
import type { Service } from "@console/contract";
import type { Jobs, Run, Runs, Values } from "./types";

/** A run's id in an address: its colon may stand as it is there. */
const named = (id: string) => encodeURIComponent(id).replace("%3A", ":");
/** A run's own page in the console, and the run a page below /jobs is of. */
export const runAt = (id: string) => `/jobs/runs/${named(id)}`;
export const runOf = (path: string) => decodeURIComponent(path.replace(/^runs\//, ""));

export const clientOf = ({ get, post }: Service) => ({
  jobs: () => get<Jobs>(""),
  runs: () => get<Runs>("/runs"),
  /** One run, with all there is about it. */
  run: (id: string) => get<{ run: Run }>(`/runs/${named(id)}`).then(({ run }) => run),
  start: (job: string, values: Values) => post<{ run: Run }>(`/${job}/start`, { values }).then(({ run }) => run),
  /** One of what the run says it `can` be asked now, with what that says to `send`. */
  ask: (run: Run, what: string, send = {}) =>
    post<{ run: Run }>(`/runs/${named(run.id)}/${what}`, send).then(({ run }) => run),
});
export type Client = ReturnType<typeof clientOf>;

/** The runs with a newer answer about one of them in its place, or first when it is new. */
export const withRun = (runs: Runs, run: Run): Runs => ({
  ...runs,
  operations: runs.operations.some((r) => r.id === run.id)
    ? runs.operations.map((r) => (r.id === run.id ? run : r))
    : [run, ...runs.operations],
});
