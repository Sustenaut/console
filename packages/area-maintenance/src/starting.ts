// What the Danger zone just asked for, followed until it is open or frozen; or, once the person
// cancels, until the engine has undone it.
import { Refused } from "@console/contract";
import type { Client } from "./client";
import type { Freezes } from "./types";

/** `ms`, or until the signal is aborted if that is sooner. */
const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((done) => {
    const timer = setTimeout(done, ms);
    signal.addEventListener("abort", () => (clearTimeout(timer), done()), { once: true });
  });
const never = new AbortController().signal;

/** Follows what `now` says has just begun, and gives each newer answer to `seen`. The end is the last
 *  of them. A look that fails is made again, unless it was cancelled: then the person is told. */
export async function followed(
  now: Freezes,
  client: Client,
  {
    signal,
    every,
    seen,
    watched,
  }: {
    signal: AbortSignal;
    every: number;
    seen: (now: Freezes) => void;
    /** Someone still looks. */
    watched: () => boolean;
  },
): Promise<Freezes> {
  const id = now.current?.id;
  let cancelled = false;
  // A Cancel is sent even when the person has just left.
  while (watched() || (signal.aborted && !cancelled)) {
    const piece = now.current?.id === id ? now.current : null;
    if (!piece) break;
    if (signal.aborted && !cancelled) {
      cancelled = true;
      now = await client.cancel(piece);
    } else {
      if (cancelled && piece.state === "failed")
        throw new Refused(
          `${piece.title} was cancelled, but it could not be undone. The State tab has the button to try again.`,
          [piece.why],
        );
      if (!cancelled && !piece.cancel) break;
      await pause(every, cancelled ? never : signal);
      if (signal.aborted && !cancelled) continue;
      now = await client.freezes().catch((e: unknown) => {
        if (cancelled) throw e;
        return now;
      });
    }
    seen(now);
  }
  return now;
}
