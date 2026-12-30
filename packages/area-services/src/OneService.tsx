// /services/OWNER/NAME: one service, each unit with what the last look found and the jobs that fit
// it, and the runs that are about it.
import type { AreaProps, Refused } from "@console/contract";
import { Reading, RefusedCallout, refusal, useFresh } from "@console/contract/fresh";
import { EndedRuns, OneRun, clientOf as jobsOf, day, going, runAt, withRun } from "@console/jobs";
import { Button, Callout, Panel } from "@sustenaut/ui";
import { useMemo, useState } from "react";
import { clientOf, pageOf, type Earlier, type Offer } from "./client";
import { Needs } from "./Needs";

const BUTTONS: Record<string, string> = { "needs.check": "Check its needs now", "needs.heal": "Heal what is missing" };
const LATEST = 5; // the runs shown; all of them are in Jobs

/** The looks before the last one, read when they are asked for. */
function EarlierLooks({ repository, read }: { repository: string; read: () => Promise<Earlier[]> }) {
  const [found, setFound] = useState<Earlier[]>();
  const [problem, setProblem] = useState<Refused>();
  if (!found)
    return (
      <>
        <RefusedCallout problem={problem} />
        <span>
          <Button onClick={() => void read().then(setFound, (e) => setProblem(refusal(e)))}>
            Show the earlier looks
          </Button>
        </span>
      </>
    );
  if (found.length === 0) return <p className="m-0 text-muted">No look is kept yet.</p>;
  return (
    <ul aria-label="Earlier looks" className="m-0 flex list-none flex-wrap gap-x-5 gap-y-2 p-0">
      {found.map((w) => (
        <li key={w.hash}>
          <a className="text-link underline" href={`${pageOf(repository)}/walks/${w.hash}`}>
            {day(w.at)}
          </a>
        </li>
      ))}
    </ul>
  );
}

export function OneService({ repository, service, jobs, every, onGo }: AreaProps & { repository: string }) {
  const client = useMemo(() => clientOf(service), [service]);
  const starts = useMemo(() => jobsOf(jobs), [jobs]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Refused>();
  const runs = useFresh(jobs, "runs", starts.runs, (it) =>
    it.operations.some((r) => r.about.includes(repository) && going(r)) ? every : undefined,
  );
  const about = runs.it?.operations.filter((r) => r.about.includes(repository)) ?? [];
  const now = about.filter(going);
  const one = useFresh(
    service,
    repository,
    () => client.one(repository),
    () => (now.length ? every : undefined),
  );
  const start = async ({ id, values }: Offer) => {
    setBusy(true);
    setProblem(undefined);
    try {
      onGo(runAt((await starts.start(id, values)).run.id));
    } catch (e) {
      setProblem(refusal(e));
      setBusy(false);
    }
  };
  return (
    <>
      <RefusedCallout problem={problem} />
      <Reading of={one} what="this service">
        {(found) => (
          <>
            {found.failure && (
              <Callout tone="danger">
                The latest look, {day(found.tried_at)}, failed: {found.failure}
              </Callout>
            )}
            {found.walked.length === 0 && <p className="m-0">It was not looked at yet.</p>}
            {found.walked.map((u) => (
              <Panel
                key={u.unit}
                eyebrow={`Looked at ${day(u.walk.at)}, at commit ${u.walk.commit.slice(0, 7)}`}
                title={found.walked.length > 1 ? `What ${u.unit} needs` : "What it needs"}
              >
                <div className="flex flex-col gap-4">
                  <span className="flex flex-wrap gap-3">
                    {u.jobs.map((job) => (
                      <Button
                        key={job.id}
                        variant={job.id === "needs.heal" && !job.blocked ? "primary" : undefined}
                        disabled={busy}
                        why={job.blocked}
                        onClick={() => void start(job)}
                      >
                        {BUTTONS[job.id] ?? job.id}
                      </Button>
                    ))}
                  </span>
                  <Needs needs={u.needs} />
                  <EarlierLooks repository={repository} read={() => client.earlier(repository, u.unit)} />
                </div>
              </Panel>
            ))}
          </>
        )}
      </Reading>
      <h2 className="m-0 font-display text-lg font-extrabold">Runs about it</h2>
      <Reading of={runs} what="its runs">
        {(found) => (
          <>
            {about.length === 0 && <p className="m-0 text-muted">None yet.</p>}
            {now.map((run) => (
              <OneRun
                key={run.id}
                run={run}
                client={starts}
                href={runAt(run.id)}
                answered={(it) => runs.put(withRun(found, it))}
              />
            ))}
            <EndedRuns label="Runs that ended" runs={about.filter((r) => !going(r)).slice(0, LATEST)} />
          </>
        )}
      </Reading>
    </>
  );
}

/** /services/OWNER/NAME/walks/HASH: what one earlier look found. */
export function EarlierLook({ repository, hash, service }: AreaProps & { repository: string; hash: string }) {
  const client = useMemo(() => clientOf(service), [service]);
  const walk = useFresh(service, hash, () => client.walk(repository, hash));
  return (
    <Reading of={walk} what="this look">
      {(it) => (
        <Panel
          eyebrow={`Looked at ${day(it.walk.at)}, at commit ${it.walk.commit.slice(0, 7)}`}
          title={`What ${it.unit} needed`}
        >
          <Needs needs={it.needs} />
        </Panel>
      )}
    </Reading>
  );
}
