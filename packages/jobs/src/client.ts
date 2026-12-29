// What the pages ask the engine about jobs, as paths below its /console/jobs (its catalogue.py).
import { Refused, type Service } from "@console/contract";
import type { Jobs, Question, Run, Runs, Values } from "./types";

/** A run's id in an address: its colon may stand as it is there. */
const named = (id: string) => encodeURIComponent(id).replace("%3A", ":");
/** A run's own page in the console, and the run a page below /jobs is of. */
export const runAt = (id: string) => `/jobs/runs/${named(id)}`;
export const runOf = (path: string) => decodeURIComponent(path.replace(/^runs\//, ""));

/** Where GitHub asks a person to let the console act for them once: the only address a press opens. */
const AT_GITHUB = "https://github.com/login/oauth/authorize?";
function goTo(address: string) {
  if (!address.startsWith(AT_GITHUB))
    throw new Refused("The answer led to an address that is not GitHub's, so it was not opened. Nothing was approved.");
  window.open(address, "_self"); // GitHub leads back to the console
}

export const clientOf = ({ get, post }: Service) => ({
  jobs: () => get<Jobs>(""),
  runs: () => get<Runs>("/runs"),
  /** One run, with all there is about it. */
  run: (id: string) => get<{ run: Run }>(`/runs/${named(id)}`).then(({ run }) => run),
  /** What a person is asked before a job that `asks_first`; its start sends back what they had `seen`. */
  question: (job: string, values: Values) => post<{ question: Question; seen: string }>(`/${job}/question`, { values }),
  /** The run, and whether the start leads on to GitHub, where the person says yes themselves. */
  start: (job: string, values: Values, seen?: string) =>
    post<{ run: Run; go?: string }>(`/${job}/start`, { values, seen }).then(({ run, go }) => {
      if (go) goTo(go);
      return { run, left: !!go };
    }),
  /** One of what the run says it `can` be asked now, with what that says to `send`. An answer may
   *  `go` on at GitHub, where the person says yes themselves. */
  ask: (run: Run, what: string, send = {}) =>
    post<{ run: Run; go?: string }>(`/runs/${named(run.id)}/${what}`, send).then(({ run, go }) => {
      if (go) goTo(go);
      return run;
    }),
});
export type Client = ReturnType<typeof clientOf>;

/** The runs with a newer answer about one of them in its place, or first when it is new. */
export const withRun = (runs: Runs, run: Run): Runs => ({
  ...runs,
  operations: runs.operations.some((r) => r.id === run.id)
    ? runs.operations.map((r) => (r.id === run.id ? run : r))
    : [run, ...runs.operations],
});
