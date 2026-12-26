// /jobs: Help (the default), Start (every job, or the one the query names) and Runs. The tabs are
// there at once: what they show is read meanwhile, and looked at again while something moves.
import { changing, type AreaProps } from "@console/contract";
import { Reading, useFresh } from "@console/contract/fresh";
import { StartJob, clientOf, going, runAt, withRun, type Run, type Runs } from "@console/jobs";
import { Button, Callout, Tabs } from "@sustenaut/ui";
import { useEffect, useMemo, useRef } from "react";
import { Help } from "./Help";
import { JobList } from "./JobList";
import { RunList } from "./Runs";

export function JobsPage({ query: text, onQuery, onGo, service, every }: AreaProps) {
  const client = useMemo(() => clientOf(service), [service]);
  const [query, update] = changing(text, onQuery);
  const jobs = useFresh(service, "jobs", client.jobs);
  const runs = useFresh(service, "runs", client.runs, (it) =>
    it.holds.length || it.operations.some(going) ? every : undefined,
  );
  // A job may be startable again once a run of one has ended.
  const open = runs.it?.operations.filter(going).length ?? 0;
  const before = useRef(open);
  useEffect(() => {
    if (open < before.current) jobs.again();
    before.current = open;
  }, [open, jobs.again]);
  const answered = (run: Run, all?: Runs) => {
    const now = all ?? runs.it;
    if (now) runs.put(withRun(now, run));
  };
  const set = (name: string, value: string) =>
    update((q) => {
      if (value) q.set(name, value);
      else q.delete(name);
    });
  const chosen = query.get("job") ?? "";
  return (
    <Tabs
      label="Jobs"
      value={query.get("tab") ?? "help"}
      onChange={(tab) => onQuery(`tab=${tab}`)}
      tabs={[
        { id: "help", label: "Help", content: <Help /> },
        {
          id: "start",
          label: "Start",
          busy: jobs.busy,
          content: (
            <Reading of={jobs} what="the jobs">
              {(found) => {
                const job = found.jobs.find((j) => j.id === chosen);
                return (
                  <>
                    {found.problem && <Callout tone="warning">{found.problem}</Callout>}
                    {chosen && (
                      <span>
                        <Button onClick={() => set("job", "")}>All jobs</Button>
                      </span>
                    )}
                    {job ? (
                      <StartJob
                        key={job.id}
                        job={job}
                        runs={runs.it?.operations}
                        client={client}
                        every={every}
                        seen={answered}
                        started={(run) => onGo(runAt(run.id))}
                        refused={jobs.again}
                      />
                    ) : chosen ? (
                      <p className="m-0">The engine has no such job now.</p>
                    ) : (
                      <JobList
                        jobs={found.jobs}
                        runs={runs.it?.operations}
                        said={query.get("find") ?? ""}
                        onSay={(said) => set("find", said)}
                        onOpen={(id) => set("job", id)}
                      />
                    )}
                  </>
                );
              }}
            </Reading>
          ),
        },
        {
          id: "runs",
          label: "Runs",
          busy: runs.busy,
          content: (
            <Reading of={runs} what="the runs">
              {(found) => (
                <RunList
                  runs={found}
                  client={client}
                  answered={answered}
                  how={query.get("how") ?? ""}
                  job={query.get("of") ?? ""}
                  onFilter={set}
                />
              )}
            </Reading>
          ),
        },
      ]}
    />
  );
}
