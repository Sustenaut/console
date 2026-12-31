// How much of a service's recovery time a deploy or a going back takes, and what that leaves a person: a
// line in the SLAs tab and on a service's page. The engine works the times out from what its deploys
// recorded (its times.py): from the start of the run to the last unit's success, waits in it.
import type { Service } from "@console/contract";
import { useFresh, type Fresh } from "@console/contract/fresh";
import { day } from "@console/jobs";
import { Tag } from "@sustenaut/ui";
import { useMemo } from "react";
import { timesOf, type Sla, type Times, type Took } from "./client";
import { long } from "./words";

const MINUTE = 60_000;
/** With less than this share of the time for restoring left, there is little for a person. */
const ENOUGH = 0.5;
/** A wait shorter than this many seconds is not worth a word. */
const WAITED = 120;

export function useTimes(services: Service): Fresh<Map<string, Times>> {
  const client = useMemo(() => timesOf(services), [services]);
  return useFresh(services, "times", client, () => MINUTE);
}

type Said = { text: string; little: boolean };

/** What the longest took, against the time that noticing leaves; the goings back where there were any,
 *  since they are what brings a service back soonest. */
function said({ uptime }: Sla, times: Times | undefined): Said | undefined {
  if (!uptime?.recovery || !uptime.seconds) return undefined;
  if (!times) return { text: "How long a deploy of it takes is not measured.", little: false };
  const { returns, deploys } = times;
  const [of, one, many] = returns.longest ? [returns, "going back", "goings back"] : [deploys, "deploy", "deploys"];
  // The engine reads only the newest records, so what isn't among them may still have been.
  const failed = returns.failed
    ? ` ${returns.failed === 1 ? "A going back" : `${returns.failed} goings back`} among its last deploys failed.`
    : "";
  if (!of.longest) return { text: `None of its last deploys was timed.${failed}`, little: false };
  const restoring = uptime.recovery - uptime.seconds;
  const { seconds, waited, at } = of.longest;
  const left = restoring - seconds;
  const which = of.count === 1 ? `the only ${one} timed` : `the longest of the last ${of.count} ${many}`;
  const text = [
    `Of the ${long(restoring)} for restoring it, ${which} took ${long(seconds)}, on ${day(at)}`,
    waited >= WAITED && waited * 2 > seconds ? ` (${long(waited)} of that before it began to roll out).` : ".",
    left >= 60 ? ` That leaves ${long(left)} to notice the call and start it.` : " That leaves no time to start it.",
    failed || (returns.longest ? "" : " No going back among its last deploys was timed."),
  ].join("");
  return { text, little: left < restoring * ENOUGH };
}

export function Restoring({ of, times }: { of: Sla; times: Fresh<Map<string, Times>> }) {
  const it = times.it && said(of, times.it.get(of.repository));
  if (!it) return null;
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span>{it.text}</span>
      {it.little && <Tag tone="warning">Little time left</Tag>}
    </span>
  );
}

/** Why no times are shown, or how old they are; nothing when they were just read. */
export function Untimed({ times: { it, problem } }: { times: Fresh<Map<string, Times>> }) {
  if (!problem) return null;
  const why = problem.status === 403 ? "Your role doesn't show how long deploys take" : "The engine doesn't answer now";
  return (
    <p className="m-0 text-sm text-muted">
      {it
        ? `${why}. The times are what it said last.`
        : `${why}${problem.status === 403 ? "" : ", so how long deploys take isn't known"}.`}
    </p>
  );
}

const each = ({ count, median, failed }: Took, one: string, many: string) =>
  [
    count > 0 && (count === 1 ? `1 ${one}` : `${count} ${many}, half of them within ${long(median!)}`),
    failed > 0 && `${failed} ${failed === 1 ? one : many} that failed`,
  ].filter(Boolean);

/** What a service's own page has besides: how many were timed, and what is in no number. */
export function Timed({ of: { deploys, returns } }: { of: Times }) {
  const parts = [...each(deploys, "deploy", "deploys"), ...each(returns, "going back", "goings back")];
  if (!parts.length) return null;
  return (
    <p className="m-0 text-sm text-muted">
      {`Timed: ${parts.join("; ")}. A mended version needs its tests and a merge first, and that is not in these times.`}
    </p>
  );
}
