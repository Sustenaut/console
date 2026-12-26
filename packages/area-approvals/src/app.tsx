// Approvals inside the console: every run that waits for a yes or no, with what is decided on, and
// what was decided before. The runs are those of Jobs; this shows no others and keeps nothing.
import type { AreaApp, AreaProps } from "@console/contract";
import { Reading, useFresh } from "@console/contract/fresh";
import { EndedRuns, OneRun, clientOf, runAt, withRun } from "@console/jobs";
import { useMemo } from "react";

function ApprovalsPage({ jobs, every }: AreaProps) {
  const client = useMemo(() => clientOf(jobs), [jobs]);
  // One may come at any time, and another person may decide it meanwhile.
  const runs = useFresh(jobs, "runs", client.runs, () => every);
  return (
    <Reading of={runs} what="what waits">
      {(found) => {
        const waiting = found.operations.filter((r) => r.state === "waiting");
        // The engine approves its own checks: nobody decided those.
        const decided = found.operations.filter((r) => r.decided && r.decided.by !== "engine");
        return (
          <>
            <h2 className="m-0 font-display text-lg font-extrabold">Waiting</h2>
            {waiting.length === 0 && <p className="m-0 text-muted">Nothing waits for a yes or no.</p>}
            {waiting.map((run) => (
              <OneRun
                key={run.id}
                run={run}
                client={client}
                href={runAt(run.id)}
                answered={(now) => runs.put(withRun(found, now))}
              />
            ))}
            <h2 className="m-0 font-display text-lg font-extrabold">Decided</h2>
            {decided.length === 0 ? (
              <p className="m-0 text-muted">None yet.</p>
            ) : (
              <EndedRuns label="What was decided" runs={decided} />
            )}
          </>
        );
      }}
    </Reading>
  );
}

export const approvalsApp: AreaApp = { crumbs: () => [], Page: ApprovalsPage, work: runAt };
