// What a person just started, followed for as long as it can be cancelled; or, once they cancel,
// until the engine has undone it.
import { Refused } from "@console/contract";
import type { Client } from "./client";
import type { Run, Runs } from "./types";

/** `ms`, or until the signal is aborted if that is sooner. */
const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((done) => {
    const timer = setTimeout(done, ms);
    signal.addEventListener("abort", () => (clearTimeout(timer), done()), { once: true });
  });
const never = new AbortController().signal;
export const cancellable = (run: Run) => run.can.some((c) => c.do === "cancel");

/** Follows `run`, which has just begun, and gives each newer answer to `seen`. The end is the last of
 *  them. A look that fails is made again, unless it was cancelled: then the person is told. */
export async function followed(
  run: Run,
  client: Client,
  {
    signal,
    every,
    seen,
    watched,
  }: {
    signal: AbortSignal;
    every: number;
    seen: (run: Run, all?: Runs) => void;
    /** Someone still looks. */
    watched: () => boolean;
  },
): Promise<Run> {
  let cancelled = false;
  // A Cancel is sent even when the person has just left.
  while (watched() || (signal.aborted && !cancelled)) {
    if (signal.aborted && !cancelled) {
      cancelled = true;
      if (!cancellable(run)) break; // it was over before the press came through
      run = await client.ask(run, "cancel");
      seen(run);
      continue;
    }
    if (cancelled && run.state === "failed")
      throw new Refused(
        `${run.title} was cancelled, but it could not be undone. Its page has the button to try again.`,
        [run.why],
      );
    if (cancelled ? run.state !== "running" : !cancellable(run)) break;
    await pause(every, cancelled ? never : signal);
    if (signal.aborted && !cancelled) continue;
    const all = await client.runs().catch((e: unknown) => {
      if (cancelled) throw e;
    });
    run = all?.operations.find((r) => r.id === run.id) ?? run;
    if (all) seen(run, all);
  }
  return run;
}
