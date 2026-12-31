// What was promised of each service and what was recorded: the SLAs tab of /health, and one
// service's own part of its page. An SLA here says how soon a service is expected back, and how soon
// its failure is noticed. It is no uptime over a month.
import type { AreaProps, Service } from "@console/contract";
import { Reading, RefusedCallout, useFresh, type Fresh } from "@console/contract/fresh";
import { day } from "@console/jobs";
import { Callout, OutLink, Tag, type Tone } from "@sustenaut/ui";
import { useMemo } from "react";
import { clientOf, pageOf, type Answer, type Outage, type Sla, type Slas } from "./client";
import { Restoring, Timed, Untimed, useTimes } from "./Restoring";
import { all, long, row } from "./words";

const MINUTE = 60_000; // what observability keeps an answer for
const LATEST = 10; // outages on a service's page, the newest

export function useSlas(service: Service): Fresh<Slas> {
  const client = useMemo(() => clientOf(service), [service]);
  return useFresh(service, "slas", client.slas, () => MINUTE);
}

const lasting = (of: Sla) => of.outages?.find((o) => !o.ended && o.seconds !== null);

/** Whether its site answers: the outage that lasts, and what the probe got, also when they differ. */
function Answers({ of }: { of: Sla }) {
  const down = lasting(of);
  return (
    <>
      {down && <Tag tone="danger">{`Down since ${day(down.started)}`}</Tag>}
      {of.answer && (!down || of.answer.up) && <Answered of={of.answer} />}
      {/* Cloud Monitoring checks it too, and the probe not every site. */}
      {!of.answer && of.outages && !down && <Tag>No outage now</Tag>}
    </>
  );
}
function Answered({ of }: { of: Answer }) {
  return of.up ? (
    <Tag tone="success">{`Answered ${day(of.at)}`}</Tag>
  ) : (
    <Tag tone="warning">{`Did not answer ${day(of.at)}`}</Tag>
  );
}

/** How soon it is expected back; nothing when nobody has said. */
const expected = ({ uptime }: Sla) => (uptime?.recovery ? `Expected back within ${long(uptime.recovery)}.` : "");

const BACK: Record<NonNullable<Outage["back"]>, [string, Tone]> = {
  met: ["Back in time", "success"],
  missed: ["Took longer", "danger"],
  unknown: ["Can't be told", "neutral"],
};
/** What came of it; nothing of one that lasts and still has time. When the site answers though
 * its outage lasts, the word that it ended may be lost, and nobody knows when it did. */
function cameOf({ back, ended, seconds }: Outage, answers: boolean) {
  const lasts = !ended && seconds !== null;
  if (!back || (lasts && back === "unknown")) return undefined;
  return lasts && answers ? "unknown" : back;
}
const CameOf = ({ it }: { it: ReturnType<typeof cameOf> }) => it && <Tag tone={BACK[it][1]}>{BACK[it][0]}</Tag>;
/** How many outages were back in time, in one line. */
function held({ outages, answer }: Sla): string {
  const said = (["met", "missed", "unknown"] as const)
    .map(
      (back) => [outages!.filter((o) => cameOf(o, !!answer?.up) === back).length, BACK[back][0].toLowerCase()] as const,
    )
    .filter(([n]) => n)
    .map(([n, words]) => `${n} ${words}`);
  return said.length ? ` Against the time: ${said.join(", ")}.` : "";
}

/** How soon each failure of it is noticed, a sentence each. */
function promises({ uptime, senders }: Sla): string[] {
  const out: string[] = [];
  if (uptime?.seconds) out.push(`When its site doesn't answer, that is noticed within ${long(uptime.seconds)}.`);
  const within = new Map<number | null, string[]>();
  for (const { name, seconds } of senders) within.set(seconds, [...(within.get(seconds) ?? []), name]);
  for (const [seconds, names] of within)
    out.push(
      seconds
        ? `When ${all(names, "or")} goes silent, that is noticed within ${long(seconds)}.`
        : `Nobody watches whether ${all(names, "or")} goes silent.`,
    );
  return out;
}
const tiers = ({ uptime, senders }: Sla) => [...new Set([uptime, ...senders].flatMap((p) => p?.tier ?? []))];

/** Its outages in one line. */
function recorded(outages: Outage[], days: number): string {
  if (!outages.length) return `No outage recorded in ${days} days.`;
  const known = outages.map((o) => o.seconds).filter((s) => s !== null);
  const many = `${outages.length} ${outages.length === 1 ? "outage" : "outages"} recorded in ${days} days`;
  const open = outages.length - known.length;
  const which = open < outages.length ? `${open} of them` : open === 1 ? "it" : "they";
  const unsaid = open ? ` How long ${which} lasted was not recorded.` : "";
  if (!known.length) return `${many}.${unsaid}`;
  const sum = long(known.reduce((a, b) => a + b, 0));
  if (known.length === 1) return `${many}, ${open ? "one " : ""}of ${sum}.${unsaid}`;
  return `${many}, ${sum} together, the longest ${long(Math.max(...known))}.${unsaid}`;
}

const Unknown = () => (
  <Callout tone="warning">
    BigQuery didn't answer, so whether the sites answer and which outages there were is not known now.
  </Callout>
);

function Row({ of, days, times }: { of: Sla; days: number; times: ReturnType<typeof useTimes> }) {
  return (
    <li className={row}>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {/* The whole row leads there. */}
        <a className="font-bold break-all text-ink after:absolute after:inset-0" href={pageOf(of.name)}>
          {of.name}
        </a>
        <Answers of={of} />
      </span>
      {expected(of) && <strong>{expected(of)}</strong>}
      {of.outages && <span>{recorded(of.outages, days) + held(of)}</span>}
      <Restoring of={of} times={times} />
      <span className="text-sm text-muted">{promises(of).join(" ")}</span>
    </li>
  );
}

export function SlaList({ service, services: engine }: AreaProps) {
  const slas = useSlas(service);
  const times = useTimes(engine);
  return (
    <Reading of={slas} what="the SLAs">
      {({ services, others, days, unanswered }) => (
        <>
          <p className="m-0 max-w-prose">
            An SLA says how soon a service is expected back after its site stops answering. An outage is recorded only
            once several places outside could not reach the site. So it can have begun earlier, by up to the time in
            which it is noticed, and a short one may leave no record. When that could decide whether a service was back
            in time, it can't be told.
          </p>
          {unanswered.length > 0 && <Unknown />}
          <Untimed times={times} />
          {!services.length && <p className="m-0">No service has an SLA here.</p>}
          <ul aria-label="Services with an SLA" className="m-0 flex list-none flex-col gap-3 p-0">
            {[...services]
              .sort((a, b) => Number(!lasting(a)) - Number(!lasting(b)))
              .map((of) => (
                <Row key={of.name} of={of} days={days} times={times} />
              ))}
          </ul>
          {others.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="m-0 font-display text-lg font-extrabold">Looked at, with no SLA</h2>
              <ul aria-label="Looked at, with no SLA" className="m-0 flex list-none flex-col gap-2 p-0">
                {others.map(({ name, address, answer }) => (
                  <li key={name} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <OutLink href={address}>{name}</OutLink>
                    <Answered of={answer} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </Reading>
  );
}

const how = ({ ended, seconds }: Outage) =>
  seconds === null ? "its end was not recorded" : `${long(seconds)}${ended ? "" : " so far"}`;

/** One service's SLA and its outages, each. Nothing for what has none. */
export function OneSla({ name, service, services }: { name: string; service: Service; services: Service }) {
  const { it, problem } = useSlas(service);
  const times = useTimes(services);
  if (!it) return problem ? <RefusedCallout problem={problem} /> : <p className="m-0 text-muted">Reading its SLA…</p>;
  const of = it.services.find((s) => s.name === name);
  if (!of || !tiers(of).length) return <p className="m-0">It has no SLA.</p>;
  const timed = times.it?.get(of.repository);
  return (
    <div className="flex flex-col gap-3">
      {it.unanswered.length > 0 && <Unknown />}
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Answers of={of} />
      </span>
      {expected(of) && (
        <p className="m-0">
          <strong>{expected(of)}</strong>
        </p>
      )}
      {of.uptime?.recovery && (
        <>
          <Restoring of={of} times={times} />
          {timed && <Timed of={timed} />}
          <Untimed times={times} />
        </>
      )}
      {promises(of).map((said) => (
        <p key={said} className="m-0">
          {said}
        </p>
      ))}
      <p className="m-0 text-sm text-muted">{`Tier: ${tiers(of).join(", ")}`}</p>
      {of.outages && <p className="m-0">{recorded(of.outages, it.days) + held(of)}</p>}
      {!!of.outages?.length && (
        <ol aria-label="Outages" className="m-0 flex list-none flex-col gap-2 p-0">
          {of.outages.slice(0, LATEST).map((o) => (
            <li key={o.started} className="grid gap-x-4 sm:grid-cols-[11rem_1fr]">
              <span className="text-sm text-muted">{day(o.started)}</span>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>{how(o)}</span>
                <CameOf it={cameOf(o, !!of.answer?.up)} />
              </span>
            </li>
          ))}
        </ol>
      )}
      {(of.outages?.length ?? 0) > LATEST && (
        <p className="m-0 text-sm text-muted">{`and ${of.outages!.length - LATEST} before`}</p>
      )}
    </div>
  );
}
