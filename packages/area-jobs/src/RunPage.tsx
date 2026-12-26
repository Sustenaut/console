// /jobs/runs/ID: one run with all there is about it, looked at again while it goes. Its address can
// be shared.
import type { AreaProps } from "@console/contract";
import { Reading, useFresh } from "@console/contract/fresh";
import { OneRun, clientOf, going, runAt } from "@console/jobs";
import { useMemo } from "react";

export function RunPage({ id, service, every, onGo }: AreaProps & { id: string }) {
  const client = useMemo(() => clientOf(service), [service]);
  const run = useFresh(
    service,
    `run ${id}`,
    () => client.run(id),
    (it) => (going(it) ? every : undefined),
  );
  return (
    <>
      <Reading of={run} what="this run">
        {(it) => (
          <OneRun
            run={it}
            client={client}
            answered={(now) => {
              if (now.id === id) run.put(now);
              else onGo(runAt(now.id));
            }}
          />
        )}
      </Reading>
      {run.problem && !run.it && (
        <p className="m-0">
          It may be too long ago.{" "}
          <a className="text-link underline" href="/jobs?tab=runs">
            See the runs the engine lists
          </a>
          .
        </p>
      )}
    </>
  );
}
