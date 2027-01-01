// /health/NAME: what is wrong with one service, what brings it back, the jobs that do it, and what
// happened: its problems and the runs about it, in one list.
import { changing, type AreaProps, type Service } from "@console/contract";
import { Reading, RefusedCallout, useFresh } from "@console/contract/fresh";
import { OneRun, StartHere, day, going, runAt, useJobs, type Run } from "@console/jobs";
import { Callout, Panel } from "@sustenaut/ui";
import { useMemo } from "react";
import { Chart } from "./Chart";
import { clientOf, restoring, type OneHealth, type Signal } from "./client";
import { Data } from "./Data";
import { WhatRuns } from "./Runs";
import { OneSla } from "./Sla";
import { Evidence, Severe, Told, Unsure, lasted, missing, told } from "./words";

const MINUTE = 60_000;
const LATEST = 20; // what happened, the newest

function Measured({ of, service }: { of: Signal; service: Service }) {
  const client = useMemo(() => clientOf(service), [service]);
  const trend = useFresh(service, `chart ${of.rule} ${of.subject} ${of.key}`, () => client.trend(of));
  if (trend.it) return <Chart of={trend.it} signal={of} />;
  // A problem as young as this has no chart yet, which is no failure.
  if (trend.problem?.status === 404) return null;
  if (trend.problem) return <RefusedCallout problem={trend.problem} />;
  return <p className="m-0 text-sm text-muted">Reading what was measured…</p>;
}

function Open({ of: s, service }: { of: Signal; service: Service }) {
  return (
    <Panel eyebrow={`Since ${day(s.started)}`} title={s.title}>
      <div className="flex flex-col gap-4">
        <span>
          <Severe of={s.severity} />
        </span>
        <p className="m-0">
          <strong>What brings it back: </strong>
          {s.restore}
        </p>
        <Told of={s} />
        {s.chart && <Measured of={s} service={service} />}
        <Evidence of={s} />
        <p className="m-0 text-sm text-muted">{s.summary}</p>
      </div>
    </Panel>
  );
}

type Happened = { at: string; said: string; more?: string; href?: string };

/** The problems and the runs as one list of what happened, the newest first. */
function happened({ open, ended }: OneHealth, runs: Run[]): Happened[] {
  const out: Happened[] = [...open, ...ended].flatMap((s) => [
    { at: s.started, said: `Began: ${s.title}`, more: told(s.slack.began, s.started) },
    ...(s.ended
      ? [
          {
            at: s.ended,
            said: `Ended: ${s.title}`,
            more: [`after ${lasted(s.started, s.ended)}`, s.slack.ended && told(s.slack.ended, s.ended)]
              .filter(Boolean)
              .join("; "),
          },
        ]
      : []),
  ]);
  for (const run of runs) {
    const href = runAt(run.id);
    out.push({ at: run.since, said: `Started: ${run.title}`, more: `by ${run.by}`, href });
    if (run.ended_at) out.push({ at: run.ended_at, said: `${run.title}: ${run.step || run.state}`, href });
  }
  return out.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, LATEST);
}

/** What the list of what happened leaves out, a line each. */
function leftOut(
  { repository, unanswered, told, open, ended }: OneHealth,
  { it, problem }: ReturnType<typeof useJobs>["runs"],
): string[] {
  const out: string[] = [];
  if (unanswered.length) out.push("Some of its problems may be missing: not everything answered, as said above.");
  if (!told && open.length + ended.length) out.push("Whether Slack was told could not be read.");
  else if (ended.some(({ slack }) => [slack.began.state, slack.ended?.state].includes("unknown")))
    out.push(
      "For some of these it is not known whether Slack was told: the notifier forgets a problem a week after it ends, and did not always record this.",
    );
  if (!repository || (it && !problem)) return out; // no run can be about it, or all were read
  if (!problem) out.push("The engine's runs are still being read.");
  else if (problem.status === 403) out.push("The engine's runs are not here: they need the role convergence.");
  else out.push(it ? "The engine's newest runs could not be read." : "The engine's runs could not be read.");
  return out;
}

function Timeline({ of, without }: { of: Happened[]; without: string[] }) {
  if (!of.length && !without.length) return <p className="m-0 text-muted">Nothing in the last 30 days.</p>;
  return (
    <div className="flex flex-col gap-3">
      {without.map((line) => (
        <p key={line} className="m-0 text-sm text-muted">
          {line}
        </p>
      ))}
      {of.length > 0 && (
        <ol aria-label="What happened" className="m-0 flex list-none flex-col gap-2 p-0">
          {of.map(({ at, said, more, href }, i) => (
            <li key={i} className="grid gap-x-4 sm:grid-cols-[11rem_1fr]">
              <span className="text-sm text-muted">{day(at)}</span>
              <span className="min-w-0 break-words">
                {href ? (
                  <a className="text-link underline" href={href}>
                    {said}
                  </a>
                ) : (
                  said
                )}
                {more && <span className="text-sm text-muted"> {more}</span>}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function OneService({
  name,
  service,
  services,
  jobs,
  every,
  query: text,
  onQuery,
  onGo,
}: AreaProps & { name: string }) {
  const client = useMemo(() => clientOf(service), [service]);
  const [query, update] = changing(text, onQuery);
  const one = useFresh(
    service,
    `one ${name}`,
    () => client.one(name),
    () => MINUTE,
  );
  const of = useJobs(jobs, every, one.again);
  const choose = (job: string) =>
    update((q) => {
      if (job) q.set("job", job);
      else q.delete("job");
    });
  if (one.problem?.status === 404 && !one.it)
    return (
      <p className="m-0">{`Nothing is known of ${name}: it is no service, and nothing was wrong with it lately.`}</p>
    );
  return (
    <Reading of={one} what="this service">
      {(found) => {
        const { repository, open } = found;
        const runs = of.runs.it?.operations.filter((run) => run.about.includes(repository)) ?? [];
        const offers = restoring(of.jobs.it?.jobs ?? [], repository);
        const lines = missing(found);
        return (
          <>
            <Unsure lines={lines} empty={!open.length} />
            {!open.length && found.sure && <Callout tone="success">Nothing is wrong with it.</Callout>}
            {open.map((s) => (
              <Open key={`${s.rule} ${s.subject}`} of={s} service={service} />
            ))}
            {repository && <WhatRuns repository={repository} services={services} of={of} />}
            <Panel title="Bring it back">
              <div className="flex flex-col gap-4">
                {!repository ? (
                  <p className="m-0">
                    {open.length
                      ? "No job here reaches it: a person has to do what is said above."
                      : "No job here reaches it."}
                  </p>
                ) : of.jobs.problem?.status === 403 ? (
                  <p className="m-0">Restoring needs the role convergence.</p>
                ) : of.jobs.problem ? (
                  <RefusedCallout problem={of.jobs.problem} />
                ) : (
                  <>
                    <StartHere
                      offers={offers}
                      of={of}
                      every={every}
                      chosen={query.get("job") ?? ""}
                      onChoose={choose}
                      onGo={onGo}
                    />
                    {of.jobs.it && !offers.length && <p className="m-0">The engine offers no job for it.</p>}
                    {offers.length > 0 && (
                      <p className="m-0 text-sm text-muted">
                        A problem ends here once its rule finds that it is gone, which can be some minutes after a run.
                      </p>
                    )}
                  </>
                )}
                {runs.filter(going).map((run) => (
                  <OneRun key={run.id} run={run} client={of.client} href={runAt(run.id)} answered={of.answered} />
                ))}
              </div>
            </Panel>
            {repository && (
              <Data
                repository={repository}
                services={services}
                of={of}
                every={every}
                chosen={query.get("job") ?? ""}
                onChoose={choose}
                onGo={onGo}
              />
            )}
            {found.service && (
              <Panel title="Its SLA">
                <OneSla name={name} service={service} services={services} />
              </Panel>
            )}
            <Panel title="What happened">
              <Timeline of={happened(found, runs)} without={leftOut(found, of.runs)} />
            </Panel>
          </>
        );
      }}
    </Reading>
  );
}
