// /repositories/OWNER/NAME: what is switched on for one repository, what main is at, the jobs that
// fit it, the earlier changes to its settings, and the runs about it.
import { changing, type AreaProps } from "@console/contract";
import { Reading, useFresh } from "@console/contract/fresh";
import { EndedRuns, OneRun, StartHere, day, going, runAt, useJobs } from "@console/jobs";
import { Button, Callout, OutLink, Panel, Tag } from "@sustenaut/ui";
import { useCallback, useMemo, type ReactNode } from "react";
import { NightlyLinks, Reasons } from "./Standing";
import {
  MERGED,
  SETTINGS,
  SUBJECTS,
  SWITCHES,
  backTo,
  clientOf,
  differences,
  type Change,
  type Repository,
} from "./client";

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

function Earlier({
  of,
  can,
  open,
  onBack,
}: {
  of: Change[];
  /** Something of it is left to put back, and it can be. */
  can: (change: Change) => boolean;
  /** The one being put back, and its form. */
  open?: { of: Change; form: ReactNode };
  onBack: (change: Change) => void;
}) {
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
          {open?.of === change
            ? open.form
            : can(change) && (
                <span>
                  <Button onClick={() => onBack(change)}>Put back</Button>
                </span>
              )}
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
  const { again } = all;
  const { again: anew } = changes;
  const ended = useCallback(() => (again(), anew()), [again, anew]);
  const of = useJobs(jobs, every, ended);
  const chosen = query.get("job") ?? "";
  /** Opens a job's form; for the settings, filled in with what `back`, a change, had before. */
  const choose = (job: string, back = "") =>
    update((q) => {
      for (const [name, value] of Object.entries({ job, back }))
        if (value) q.set(name, value);
        else q.delete(name);
    });
  return (
    <Reading of={all} what="this repository">
      {(found) => {
        const r = found.repositories.find((it) => it.repository === repository);
        if (!r) return <p className="m-0">{found.problem || `There is no repository called ${repository}.`}</p>;
        const about = of.runs.it?.operations.filter((run) => run.about.includes(repository));
        const projects = found.repositories.map((it) => it.settings.project);
        const back = changes.it?.changes.find((it) => it.sha === query.get("back"));
        const fill = back && backTo(back, r.settings, projects);
        const offered = of.jobs.it?.jobs.some((job) => job.id === SETTINGS && !job.blocked);
        const putting = chosen === SETTINGS && fill ? back : undefined;
        const start = { of, every, chosen, onChoose: (id: string) => choose(id), onGo };
        const settings = (
          <StartHere
            {...start}
            offers={[{ id: SETTINGS, values: { repository }, title: "Change the settings", fill }]}
          />
        );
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
                {!putting && settings}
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
                <NightlyLinks of={r.nightly} />
                <StartHere {...start} offers={r.jobs} />
                <span className="text-sm">
                  <OutLink href={`https://github.com/${repository}`}>Open it on GitHub</OutLink>
                </span>
              </div>
            </Panel>
            {r.grades && (
              <Panel eyebrow="As the release board grades it" title={`Overall: ${r.grades.overall}`}>
                <dl className="m-0 flex flex-col gap-4">
                  {SUBJECTS.map(([key, title]) => (
                    <div key={key}>
                      <dt className="font-semibold">{title}</dt>
                      <dd className="m-0 text-sm">
                        <Reasons of={r.grades![key]} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </Panel>
            )}
            <Panel title="Earlier changes to its settings">
              <Reading of={changes} what="the changes">
                {(it) =>
                  it.problem ? (
                    <Callout tone="warning">{it.problem}</Callout>
                  ) : (
                    <Earlier
                      of={it.changes}
                      can={(change) => !!offered && backTo(change, r.settings, projects) !== undefined}
                      open={
                        putting && {
                          of: putting,
                          form: (
                            <>
                              <Callout>
                                The form is filled in with what this change replaced, and only what is in the form is
                                put back. What the engine keeps in place, and the variables, stay as they are.
                              </Callout>
                              {settings}
                            </>
                          ),
                        }
                      }
                      onBack={(change) => choose(SETTINGS, change.sha)}
                    />
                  )
                }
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
