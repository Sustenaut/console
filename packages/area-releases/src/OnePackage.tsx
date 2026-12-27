// /releases/NAME: one package, the changes that wait, the jobs that fit it, and the runs about it.
import { changing, type AreaProps } from "@console/contract";
import { Reading, useFresh } from "@console/contract/fresh";
import { EndedRuns, OneRun, going, runAt, useJobs } from "@console/jobs";
import { OutLink, Panel, Tag } from "@sustenaut/ui";
import { useMemo } from "react";
import { WENT, besideCurrent, clientOf, goes, moves, type Change } from "./client";
import { Start } from "./Start";

const LATEST = 5; // the runs shown; all of them are in Jobs

function Changes({ label, of }: { label: string; of: Change[] }) {
  return (
    <ul aria-label={label} className="m-0 flex list-none flex-col gap-3 p-0">
      {of.map((w, n) => (
        <li key={n} className="flex flex-col items-start gap-1">
          <Tag>{w.category}</Tag>
          <span className="break-words">{w.change.replaceAll("`", "")}</span>
        </li>
      ))}
    </ul>
  );
}

export function OnePackage({ name, service, jobs, every, query: text, onQuery, onGo }: AreaProps & { name: string }) {
  const client = useMemo(() => clientOf(service), [service]);
  const [query, update] = changing(text, onQuery);
  const all = useFresh(service, "all", client.all, (it) => (moves(it) ? every : undefined));
  const of = useJobs(jobs, every, all.again);
  return (
    <Reading of={all} what="this package">
      {(found) => {
        const p = besideCurrent(found.packages, of.runs.it?.operations).find((it) => it.name === name);
        if (!p) return <p className="m-0">There is no package called {name}.</p>;
        // A run that names the repository is about the package its jobs are of.
        const ours = p.by_hand && !p.jobs.length ? [p.name] : [p.name, p.repository];
        const about = of.runs.it?.operations.filter(
          (r) => r.area === "releases" && ours.some((it) => r.about.includes(it)),
        );
        return (
          <>
            <Panel
              eyebrow={p.version ? `Released: ${p.version}` : "Not released yet"}
              title={p.waits.length ? "What waits to be released" : "Nothing waits to be released"}
            >
              <div className="flex flex-col gap-4">
                {p.waits.length > 0 && (
                  <>
                    <p className="m-0">{goes(p, found.problem)}.</p>
                    <Changes label="Changes that wait" of={p.waits} />
                  </>
                )}
                {p.internal.length > 0 && (
                  <>
                    <p className="m-0 text-sm text-muted">
                      {p.waits.length
                        ? "These go with them. Nothing users run shows them:"
                        : "Only changes that nothing users run shows, which are not released alone:"}
                    </p>
                    <Changes label="Internal changes" of={p.internal} />
                  </>
                )}
                {p.published.map((it) => (
                  <p
                    key={it.workflow}
                    className={`m-0 ${it.state === "failed" ? "rounded-control bg-warn-soft px-3.5 py-2.5" : ""}`}
                  >
                    Publishing {it.version} {WENT[it.state]}.{" "}
                    {it.url && <OutLink href={it.url}>Its run of {it.workflow}</OutLink>}
                  </p>
                ))}
                <Start
                  offers={p.jobs.map((job) => ({
                    ...job,
                    // The wave, of this package by itself.
                    title: found.jobs.includes(job.id) ? `Release ${p.name} by itself` : undefined,
                  }))}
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
                  <OutLink href={`https://github.com/${p.repository}/releases`}>Its releases on GitHub</OutLink>
                </span>
              </div>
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
