// What was read before is shown at once, while it is read again: a page never waits for its service
// when it has something to show, and says how old that is. It is kept by the console's page alone,
// never in the browser's storage: it may name people, and must be gone when the page is.
import { Button, Callout } from "@sustenaut/ui";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Refused, type Service } from "./app";

/** `turn` counts the reads as they were asked: a late answer never replaces a newer one. */
type Got<T> = { it: T; at: Date; turn: number };
let turns = 0;
/** What was read, for as long as the console keeps the service. */
const kept = new WeakMap<Service, Map<string, Got<unknown>>>();
function keptFor(service: Service) {
  if (!kept.has(service)) kept.set(service, new Map());
  return kept.get(service)!;
}

export const refusal = (e: unknown) => (e instanceof Refused ? e : new Refused(String(e)));

export type Fresh<T> = {
  /** The newest answer; none until the first one came. */
  it?: T;
  at?: Date;
  /** It is being read now, and not only looked at again because it moves. */
  busy: boolean;
  /** The last read failed. */
  problem?: Refused;
  /** Reads it again now. */
  again: () => void;
  /** Takes a newer answer that came another way: what a button answered. */
  put: (it: T) => void;
};

/** The answer to `ask`, kept under `key` and asked for anew each time it is shown. Until the answer
 *  for another key arrives, the one before it stays. `next` says, for an answer that will move, how
 *  long until the next look, in milliseconds; nobody looks while the page is hidden. */
export function useFresh<T>(
  service: Service,
  key: string,
  ask: () => Promise<T>,
  next?: (it: T) => number | undefined,
): Fresh<T> {
  const mine = keptFor(service);
  const [turn, setTurn] = useState({ n: 0, quiet: false });
  const [shown, setShown] = useState<Got<T>>();
  const [ended, setEnded] = useState<{ key: string; n: number; problem?: Refused }>();
  const keep = useCallback(
    (it: T, asked: number) => {
      const got = { it, at: new Date(), turn: asked };
      if (asked > (mine.get(key)?.turn ?? 0)) mine.set(key, got);
      return got;
    },
    [mine, key],
  );
  useEffect(() => {
    let live = true;
    const asked = ++turns;
    const end = (problem?: Refused) => live && setEnded({ key, n: turn.n, problem });
    ask().then(
      (it) => {
        const got = keep(it, asked);
        if (live) setShown(got);
        end();
      },
      // Nothing is wrong when a newer answer came meanwhile, from a button.
      (e) => end(asked < (mine.get(key)?.turn ?? 0) ? undefined : refusal(e)),
    );
    return () => {
      live = false;
    };
  }, [keep, key, turn]); // eslint-disable-line react-hooks/exhaustive-deps

  const over = ended?.key === key && ended.n === turn.n;
  const problem = ended?.key === key && (over || turn.quiet) ? ended.problem : undefined;
  // After a failure only this key's own answer may stand: another's would pass for it.
  const got = (mine.get(key) as Got<T> | undefined) ?? (problem ? undefined : shown);

  const wait = over && got ? next?.(got.it) : undefined;
  useEffect(() => {
    if (wait === undefined) return;
    const look = () => {
      if (!document.hidden) setTurn(({ n }) => ({ n: n + 1, quiet: true }));
    };
    const timer = setTimeout(look, wait);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [wait, ended]);

  const again = useCallback(() => setTurn(({ n }) => ({ n: n + 1, quiet: false })), []);
  const put = useCallback(
    (it: T) => {
      setShown(keep(it, ++turns));
      setEnded((now) => now && { ...now, problem: undefined });
    },
    [keep],
  );
  return { it: got?.it, at: got?.at, busy: !over && !turn.quiet, problem, again, put };
}

const clock = (at: Date) => at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** A refusal, in the service's own words. */
export function RefusedCallout({ problem, lines = [] }: { problem?: Refused; lines?: string[] }) {
  return (
    problem && (
      <Callout tone="danger" details={[...problem.lines, ...lines]}>
        {problem.message}
      </Callout>
    )
  );
}

/** How fresh the content is, above it; the content itself once there is any. */
export function Reading<T>({
  of,
  what,
  children,
}: {
  of: Fresh<T>;
  /** What is read, as "Reading … now" says it: "who has access". */
  what: string;
  children: (it: T) => ReactNode;
}) {
  const at = of.at && clock(of.at);
  const still = at ? [`Below is what was read at ${at}.`] : [];
  return (
    <div className="flex flex-col gap-4">
      {of.problem ? (
        <>
          <RefusedCallout problem={of.problem} lines={still} />
          <span>
            <Button onClick={of.again}>Try again</Button>
          </span>
        </>
      ) : (
        <p role="status" className="m-0 text-sm text-muted">
          {of.busy || !at ? [`Reading ${what}…`, ...still].join(" ") : `Read at ${at}.`}
        </p>
      )}
      {of.it !== undefined && children(of.it)}
    </div>
  );
}
