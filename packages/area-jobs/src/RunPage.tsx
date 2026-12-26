// /jobs/runs/ID: one run with all there is about it, looked at again while it goes. Its address can
// be shared.
import type { AreaProps } from "@console/contract";
import { Reading, useFresh } from "@console/contract/fresh";
import { OneRun, clientOf, going, runAt } from "@console/jobs";
import { Callout } from "@sustenaut/ui";
import { useEffect, useMemo } from "react";

export function RunPage({ id, service, every, onGo, onName }: AreaProps & { id: string }) {
  const client = useMemo(() => clientOf(service), [service]);
  const run = useFresh(
    service,
    `run ${id}`,
    () => client.run(id),
    (it) => (going(it) ? every : undefined),
  );
  const title = run.it?.title;
  // `onName` is a new function at each drawing; the page is made anew for each path, so the title is enough.
  useEffect(() => {
    if (title) onName(title);
  }, [title]); // eslint-disable-line react-hooks/exhaustive-deps
  // What was read of it before is not shown: it would say that the run still goes.
  if (run.problem?.status === 404)
    return (
      <Callout tone="warning">
        The engine does not have this run. It keeps only the latest ones, so this one is too old, or its address is
        wrong. How it went can't be seen here.{" "}
        <a className="text-link underline" href="/jobs?tab=runs">
          See the runs the engine has
        </a>
        .
      </Callout>
    );
  return (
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
  );
}
