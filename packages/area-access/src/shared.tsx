// What the Team access page and a person's page share: the address's query as the page's state, the change in
// flight (followed until it ends), and a refusal shown as the engine said it.
import { Refused } from "@console/contract";
import { Button, Callout, OutLink, PausedNotice, pauseEnd, Spinner, Tag, type Tone } from "@sustenaut/ui";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { AccessClient, ChangeView, Frozen } from "./types";

/** The page's state as the address's query, and a change to it. */
export function changing(query: string, onQuery: (query: string) => void) {
  const now = new URLSearchParams(query);
  const update = (change: (q: URLSearchParams) => void) => {
    const next = new URLSearchParams(now);
    change(next);
    onQuery(next.toString());
  };
  return [now, update] as const;
}

/** The address of a page on the engine's own site (the app gives it). */
export const EnginePage = createContext((path: string) => path);

/** A link out of the console, in a tab of its own: a run on the engine's site, a commit on GitHub. */
export function Out({ href, children }: { href: string; children: ReactNode }) {
  const page = useContext(EnginePage);
  return <OutLink href={href.startsWith("/") ? page(href) : href}>{children}</OutLink>;
}

export type Said = { tone: Tone; text: string; lines?: string[]; href?: string };

export function said(e: unknown): Said {
  const refused = e instanceof Refused ? e : new Refused(String(e));
  return { tone: "danger", text: refused.message, lines: refused.lines };
}

export function SaidCallout({ said: s }: { said: Said | null }) {
  if (!s) return null;
  return (
    <Callout tone={s.tone} details={s.lines}>
      {s.href ? <Out href={s.href}>{s.text}</Out> : s.text}
    </Callout>
  );
}

const STEPS: Record<string, string> = {
  opened: "Pull request opened, waiting for its checks",
  merged: "Merged, checking the plan",
  fulfilling: "Fulfil running",
  applied: "Applied",
  failed: "Failed",
  cancelled: "Cancelled",
  "not-cancelled": "Not cancelled",
  "needs-approval": "Waiting for a person's approval",
};
const TONES: Record<string, Tone> = {
  applied: "success",
  failed: "danger",
  cancelled: "warning",
  "not-cancelled": "warning",
  "needs-approval": "warning",
};

/** Polls a change in flight every `every` ms until it ends; the latest view of it. */
export function useFollowed(change: ChangeView, client: AccessClient, every: number) {
  const [now, setNow] = useState(change);
  useEffect(() => setNow(change), [change]);
  useEffect(() => {
    if (now.ended) return;
    const timer = setTimeout(() => {
      client
        .changeState(now.id)
        .then(setNow)
        .catch(() => setNow({ ...now })); // asked again after the next wait
    }, every);
    return () => clearTimeout(timer);
  }, [now, client, every]);
  return now;
}

/** A confirmed change, as a Log line or the State tab shows it: what it does, its pull request and
 *  run, and where it is, with a spinner while it is in flight; Request cancel when `mayCancel`. */
export function ChangeLine({
  change,
  client,
  mayCancel,
  every,
  onEnd,
}: {
  change: ChangeView;
  client: AccessClient;
  mayCancel?: boolean;
  every: number;
  onEnd?: (change: ChangeView) => void;
}) {
  const now = useFollowed(change, client, every);
  const [problem, setProblem] = useState<Said | null>(null);
  const told = useRef(change.ended);
  useEffect(() => {
    if (now.ended && !told.current) {
      told.current = true;
      onEnd?.(now);
    }
  }, [now, onEnd]);
  const cancel = async () => {
    try {
      await client.cancel(now.id);
      setProblem(null);
    } catch (e) {
      setProblem(said(e));
    }
  };
  return (
    <div className="flex flex-col gap-1.5" aria-live="polite">
      <span className="flex flex-wrap items-center gap-2">
        {!now.ended && <Spinner label="In flight" />}
        <Tag tone={TONES[now.step] ?? "neutral"}>{STEPS[now.step] ?? now.step}</Tag>
        <span className="font-semibold">{describe(now)}</span>
        <span className="text-sm text-muted">
          by {now.by}, {now.started_at}
        </span>
      </span>
      <span className="flex flex-wrap gap-3 text-sm">
        {now.pull.url && <Out href={now.pull.url}>Pull request #{now.pull.number}</Out>}
        {now.run && <Out href={now.run}>Its Fulfil run</Out>}
      </span>
      {now.said && now.ended && <span className="text-sm">{now.said}</span>}
      {now.cancel.by && !now.ended && (
        <span className="text-sm text-muted">
          Cancel requested by {now.cancel.by}
          {now.cancel.why ? ` (${now.cancel.why})` : ""}: waiting to see whether it could be cancelled.
        </span>
      )}
      {mayCancel && !now.ended && !now.cancel.by && (
        <span>
          <Button size="small" variant="warning" onClick={() => void cancel()}>
            Request cancel
          </Button>
        </span>
      )}
      <SaidCallout said={problem} />
    </div>
  );
}

/** What a change does, in a few words. */
export function describe(change: ChangeView): string {
  const parts = change.asked.map((a) => {
    if (a.change === "join") return `put ${a.address} in ${a.set}`;
    if (a.change === "add-person") return `invite ${a.address} into ${a.sets.join(", ")}`;
    if (a.change === "describe") return `describe ${a.set}`;
    if (a.change === "grant") return `put ${a.permission} in ${a.set}`;
    return `take ${a.address} out of ${a.set}`;
  });
  return parts.join("; ") || change.kind;
}

/** The sentence a freeze puts on every access action, with its end in the reader's own time. */
const paused = (what: string, end: string) => `${what} is being updated: access changes are paused until ${end}.`;

/** Why an access action waits while a freeze holds the lock. */
export const frozenSaid = (frozen: Frozen) => paused(frozen.what, pauseEnd(frozen.until));

/** The banner while a freeze holds the lock: Save and Remove person wait, and say why. */
export function FrozenBanner({ frozen }: { frozen?: Frozen | null }) {
  if (!frozen) return null;
  return <PausedNotice until={frozen.until} say={(end) => paused(frozen.what, end)} />;
}
