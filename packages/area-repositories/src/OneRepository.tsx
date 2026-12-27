// /repositories/OWNER/NAME: what is switched on for one repository, what main is at, the jobs that
// fit it, the earlier changes to its settings, and the runs about it.
import { changing, type AreaProps } from "@console/contract";
import { Reading, useFresh } from "@console/contract/fresh";
import { EndedRuns, OneRun, StartHere, day, going, runAt, useJobs } from "@console/jobs";
import { Callout, OutLink, Panel, Tag } from "@sustenaut/ui";
import { useMemo } from "react";
import { MERGED, SWITCHES, clientOf, differences, type Change, type Repository } from "./client";

const LATEST = 5; // the runs shown; all of them are in Jobs

function Switches({ of }: { of: Repository }) {
  return (
    <ul aria-label="Settings" className="m-0 flex list-none flex-col gap-4 p-0">
      {SWITCHES.map(({ key, title, help }) => {
        const [state, why] = key === "queue" ? MERGED[of.merged_by] : [of.settings[key] ? "On" : "Off", help];
        return (
          <li key={key} className="flex items-start justify-between gap-4">
            <span className="flex flex-col">
              <span className="font-semibold">{title}</span>
              <span className="text-sm text-muted">{why}</span>
            </span>
            <strong className={state === "On" ? "" : "text-muted"}>{state}</strong>
          </li>
        );
      })}
    </ul>
  );
}

function Earlier({ of }: { of: Change[] }) {
  if (!of.length) return <p className="m-0 text-muted">None lately.</p>;
  return (
    <ul aria-label="Earlier changes" className="m-0 flex list-none flex-col gap-4 p-0">
      {of.map((change) => (
        <li key={change.sha} className="flex flex-col gap-1">
          {differences(change).map((line) => (
            <span key={line} className="font-semibold">
              {line}
            </span>
          ))}
          <span className="text-sm text-muted">
            {day(change.at)}. <OutLink href={change.url}>{change.title}</OutLink>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function OneRepository({
  repository,
  service,
  jobs,
  every,
  query: text,
  onQuery,
  onGo,
}: AreaProps & { repository: string }) {
  const client = useMemo(() => clientOf(service), [service]);
  const [query, update] = changing(text, onQuery);
  const all = useFresh(service, "all", client.all);
  const changes = useFresh(service, `changes ${repository}`, () => client.changes(repository));
  const of = useJobs(jobs, every, all.again);
  return (
    <Reading of={all} what="this repository">
      {(found) => {
        const r = found.repositories.find((it) => it.repository === repository);
        if (!r) return <p className="m-0">{found.problem || `There is no repository called ${repository}.`}</p>;
        const about = of.runs.it?.operations.filter((run) => run.about.includes(repository));
        return (
          <>
            <Panel eyebrow={r.settings.project || "In no project"} title="What is switched on">
              <div className="flex flex-col gap-4">
                <Switches of={r} />
                {r.settings.variables.length > 0 && (
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">Variables it is given on GitHub</span>
                    {r.settings.variables.map((name) => (
                      <Tag key={name}>{name}</Tag>
                    ))}
                  </span>
                )}
              </div>
            </Panel>
            <Panel
              eyebrow={r.private ? "Private" : r.read ? "Public" : undefined}
              title={r.version ? `Released: ${r.version}` : "The repository"}
            >
              <div className="flex flex-col gap-4">
                <p className="m-0 break-words">
                  {r.read
                    ? `Main is at ${r.commit.slice(0, 7)}: ${r.subject}`
                    : "The engine has not read this repository, so it knows only its settings."}
                </p>
                <StartHere
                  offers={r.jobs}
                  of={of}
                  every={every}
                  chosen={query.get("job") ?? ""}
                  onChoose={(id) =>
                    update((q) => {
                      if (id) q.set("job", id);
                      else q.delete("job");
                    })
                  }
                  onGo={onGo}
                />
                <span className="text-sm">
                  <OutLink href={`https://github.com/${repository}`}>Open it on GitHub</OutLink>
                </span>
              </div>
            </Panel>
            <Panel title="Earlier changes to its settings">
              <Reading of={changes} what="the changes">
                {(it) => (it.problem ? <Callout tone="warning">{it.problem}</Callout> : <Earlier of={it.changes} />)}
              </Reading>
            </Panel>
            <h2 className="m-0 font-display text-lg font-extrabold">Runs about it</h2>
            <Reading of={of.runs} what="its runs">
              {() => (
                <>
                  {about?.length === 0 && <p className="m-0 text-muted">None yet.</p>}
                  {about?.filter(going).map((run) => (
                    <OneRun key={run.id} run={run} client={of.client} href={runAt(run.id)} answered={of.answered} />
                  ))}
                  <EndedRuns label="Runs that ended" runs={about?.filter((r) => !going(r)).slice(0, LATEST) ?? []} />
                </>
              )}
            </Reading>
          </>
        );
      }}
    </Reading>
  );
}
