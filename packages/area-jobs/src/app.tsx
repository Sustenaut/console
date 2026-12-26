// Jobs inside the console: every job and every run at /jobs, one run at /jobs/runs/ID.
import type { AreaApp, AreaProps } from "@console/contract";
import { runAt, runOf } from "@console/jobs";
import { JobsPage } from "./Page";
import { RunPage } from "./RunPage";

export const jobsApp: AreaApp = {
  crumbs: (path) =>
    path
      ? [
          { label: "Runs", href: "/jobs?tab=runs" },
          { label: "Run", about: runOf(path) },
        ]
      : [],
  Page: (props: AreaProps) => (props.path ? <RunPage {...props} id={runOf(props.path)} /> : <JobsPage {...props} />),
  work: runAt,
};
