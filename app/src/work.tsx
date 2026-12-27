// What runs, or lately ended, drawn from what the services say: on the landing page, and on the
// page of its area beside the button that started it.
import type { Running, Work } from "@console/contract";
import { OutLink, OperationStatus } from "@sustenaut/ui";
import { useEffect, useState } from "react";
import { apps } from "./apps";

const DAY = 24 * 3600 * 1000;
const moving = (w: Work) => w.state === "asked" || w.state === "running";
const going = (w: Work) => moving(w) || w.state === "waiting"; // for a person, perhaps for hours

/** Worth a person's look: it goes on, it waits to be tried again, or it ended in the last day. */
export const recent = (w: Work, now: number) => going(w) || w.again || now - Date.parse(w.endedAt) < DAY;

/** How long until the next read, in milliseconds: often while something moves. */
export type Pace = (moving: boolean) => number;
const usual: Pace = (moving) => (moving ? 2000 : 30_000);

/** What the services say now, read again and again while the page can be seen. Undefined until the
 *  first answer; a read that fails keeps no old answer, so nothing stale looks current. */
export function useRunning(pace: Pace = usual): Running | undefined {
  const [running, setRunning] = useState<Running>();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let over = false;
    const read = async () => {
      clearTimeout(timer);
      let found: Running = { work: [], unread: ["the console's server"] };
      try {
        const answer = await fetch("/api/operations", { headers: { accept: "application/json" } });
        if (answer.ok) found = (await answer.json()) as Running;
      } catch {
        // said on the page, as unread
      }
      if (over) return;
      setRunning(found);
      clearTimeout(timer); // the page may have been shown again meanwhile, and read too
      if (!document.hidden) timer = setTimeout(() => void read(), pace(found.work.some(moving)));
    };
    const shown = () => {
      if (!document.hidden) void read();
    };
    void read();
    document.addEventListener("visibilitychange", shown);
    return () => {
      over = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", shown);
    };
  }, [pace]);
  return running;
}

const clock = (at: string) =>
  at && new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const day = (at: string) => new Date(at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

function about(w: Work): string {
  const started = `Started by ${w.by}, ${day(w.since)}${w.reason && `: ${w.reason}`}.`;
  if (w.endedAt) return `${started} Ended ${day(w.endedAt)}.`;
  return going(w) && w.expectedEnd ? `${started} Ends by ${day(w.expectedEnd)}.` : started;
}

/** To where the work is shown step by step, and acted on: GitHub itself for what waits to be approved
 *  there; its own page here, once its area has moved in (that page leads on to GitHub); else its run on GitHub or the service's own site. */
function Look({ work: w }: { work: Work }) {
  const github = w.href.startsWith("https://github.com/");
  const waits = w.state === "waiting";
  const inside = Object.hasOwn(apps, w.area) && !(waits && github) ? apps[w.area].work?.(w.id) : undefined;
  const words = w.again
    ? "Try again"
    : inside || !github
      ? waits
        ? "Decide"
        : "Details"
      : waits
        ? "Approve on GitHub"
        : "See the run";
  if (!inside)
    return (
      <OutLink href={w.href} variant="action" className="min-h-control">
        {words}
      </OutLink>
    );
  return (
    <a href={inside} className="inline-flex min-h-control items-center font-semibold text-link">
      {words}
    </a>
  );
}

/** `area` leaves out the other areas' work. Nothing at all is drawn when there is nothing to say. */
export function RunningWork({ running, area }: { running?: Running; area?: string }) {
  if (!running) return null;
  const work = running.work.filter((w) => (!area || w.area === area) && recent(w, Date.now()));
  if (work.length === 0 && running.unread.length === 0) return null;
  return (
    <section aria-labelledby="running" className="flex flex-col gap-3">
      <h2 id="running" className="m-0 font-display text-xl font-extrabold">
        Running and lately ended
      </h2>
      {running.unread.map((name) => (
        <p key={name} role="alert" className="m-0 rounded-control bg-warn-soft px-3.5 py-2.5">
          What runs could not be read from {name}, so something may be running that is not shown here.
        </p>
      ))}
      {work.map((w) => (
        <OperationStatus
          key={w.id}
          operation={{
            ...w,
            steps: w.steps.map((s) => ({ ...s, at: clock(s.at) })),
            href: undefined,
            detail: about(w),
            action: <Look work={w} />,
          }}
        />
      ))}
    </section>
  );
}
