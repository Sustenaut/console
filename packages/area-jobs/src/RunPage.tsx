// /jobs/runs/ID: one run, looked at again while it goes. Its address can be shared.
import type { AreaProps } from "@console/contract";
import { Reading, useFresh } from "@console/contract/fresh";
import { useMemo } from "react";
import { clientOf, runAt, withRun } from "./client";
import { OneRun } from "./OneRun";
import { going } from "./words";

export function RunPage({ id, service, every, onGo }: AreaProps & { id: string }) {
  const client = useMemo(() => clientOf(service), [service]);
  const runs = useFresh(service, "runs", client.runs, (it) =>
    it.operations.some((r) => r.id === id && going(r)) ? every : undefined,
  );
  return (
    <Reading of={runs} what="this run">
      {(found) => {
        const run = found.operations.find((r) => r.id === id);
        if (!run)
          return (
            <p className="m-0">
              The engine lists no such run: it may be too long ago.{" "}
              <a className="text-link underline" href="/jobs?tab=runs">
                See the runs it lists
              </a>
              .
            </p>
          );
        return (
          <OneRun
            run={run}
            client={client}
            answered={(now) => {
              runs.put(withRun(found, now));
              if (now.id !== id) onGo(runAt(now.id));
            }}
          />
        );
      }}
    </Reading>
  );
}
