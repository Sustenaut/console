// What was read before is shown at once, while it is read again: the page never waits for the engine
// when it has something to show, and says how old that is. It is kept by the console's page alone,
// never in the browser's storage: it names people, and must be gone when the page is.
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { said, SaidCallout, type Said } from "./shared";

/** `turn` counts the reads as they were asked: a late answer never replaces a newer one. */
type Got<T> = { it: T; at: Date; turn: number };
let turns = 0;
export type Kept = Map<string, Got<unknown>>;

export type Fresh<T> = {
  /** The newest answer; none until the first one came. */
  it?: T;
  at?: Date;
  /** It is being read now. */
  busy: boolean;
  /** The last read failed. */
  problem?: Said;
  /** Reads it again now. */
  again: () => void;
};

/** The answer to `ask`, kept under `key` and asked for anew each time it is shown. Until the answer
 *  for another key arrives, the one before it stays. */
export function useFresh<T>(kept: Kept, key: string, ask: () => Promise<T>): Fresh<T> {
  const [turn, setTurn] = useState(0);
  const [shown, setShown] = useState<Got<T>>();
  const [ended, setEnded] = useState<{ key: string; turn: number; problem?: Said }>();
  useEffect(() => {
    let live = true;
    const asked = ++turns;
    const end = (problem?: Said) => live && setEnded({ key, turn, problem });
    ask().then(
      (it) => {
        const got = { it, at: new Date(), turn: asked };
        if (asked > (kept.get(key)?.turn ?? 0)) kept.set(key, got);
        if (live) setShown(got);
        end();
      },
      (e) => end(said(e)),
    );
    return () => {
      live = false;
    };
  }, [kept, key, turn]); // eslint-disable-line react-hooks/exhaustive-deps
  const again = useCallback(() => setTurn((n) => n + 1), []);
  const busy = ended?.key !== key || ended.turn !== turn;
  const problem = busy ? undefined : ended.problem;
  const own = kept.get(key) as Got<T> | undefined;
  // After a failure only this key's own answer may stand: another's would pass for it.
  const got = own ?? (problem ? undefined : shown);
  return { it: got?.it, at: got?.at, busy, problem, again };
}

const clock = (at: Date) => at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** A tab's name, with a small spinner while what it shows is being read. For the eye alone: the tab
 *  itself says it in words (`Reading`). Its place is kept, so no tab moves when it comes or goes. */
export function TabName({ busy, children }: { busy: boolean; children: string }) {
  return (
    <span className="relative -mr-1.5 pr-5">
      {children}
      {busy && (
        <span
          aria-hidden="true"
          data-busy=""
          className="absolute top-1/2 right-0 -mt-1.5 inline-block size-3 animate-spin rounded-full border-2 border-rule border-t-primary motion-reduce:[animation-duration:4s]"
        />
      )}
    </span>
  );
}

/** How fresh the content is, above it; the content itself once there is any. */
export function Reading<T>({ of, children }: { of: Fresh<T>; children: (it: T) => ReactNode }) {
  const at = of.at && clock(of.at);
  const still = at ? [`Below is what was read at ${at}.`] : [];
  return (
    <div className="flex flex-col gap-4">
      {of.problem ? (
        <SaidCallout said={{ ...of.problem, lines: [...(of.problem.lines ?? []), ...still] }} />
      ) : (
        <p role="status" className="m-0 text-sm text-muted">
          {of.busy ? ["Reading who has access…", ...still].join(" ") : `Read at ${at}.`}
        </p>
      )}
      {of.it !== undefined && children(of.it)}
    </div>
  );
}
