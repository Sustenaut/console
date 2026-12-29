// The jobs and their runs, read and kept fresh for a page that starts them: looked at again while
// something moves, the jobs once more when a run ends, and now and then while one can't be started.
import type { Service } from "@console/contract";
import { useFresh } from "@console/contract/fresh";
import { useEffect, useMemo, useRef } from "react";
import { clientOf, withRun } from "./client";
import type { Run, Runs } from "./types";
import { going } from "./words";

/** How long after a run ended its job is looked at often, in milliseconds: the engine looks for the
 *  end of a run on GitHub as long. */
const SOON = 120_000;

/** `every` is how long between two looks while something moves, in milliseconds; `ended` is called when
 *  a run ended, to read again what it may have changed. */
export function useJobs(service: Service, every: number, ended?: () => void) {
  const client = useMemo(() => clientOf(service), [service]);
  // What holds a job back can end after its last run did here, mostly a moment later: the engine
  // still has to see the end of it on GitHub.
  const ending = useRef(0);
  const jobs = useFresh(service, "jobs", client.jobs, (it) => {
    if (!it.jobs.some((job) => job.blocked)) return undefined;
    return Date.now() < ending.current ? every : every * 5;
  });
  const runs = useFresh(service, "runs", client.runs, (it) =>
    it.holds.length || it.operations.some(going) ? every : undefined,
  );
  const open = runs.it?.operations.filter(going).length ?? 0;
  const before = useRef(open);
  useEffect(() => {
    if (open < before.current) {
      ending.current = Date.now() + SOON;
      jobs.again();
      ended?.();
    }
    before.current = open;
  }, [open, jobs.again, ended]);
  /** Takes what a button answered about one run, or about them all. */
  const answered = (run: Run, all?: Runs) => {
    const now = all ?? runs.it;
    if (now) runs.put(withRun(now, run));
  };
  return { client, jobs, runs, answered };
}
