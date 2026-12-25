// The Fleet runs tab: each scheduled run a state repository declares, when it runs next, how the
// latest went, and Run now.
import type { Refused } from "@console/contract";
import { refusal, RefusedCallout } from "@console/contract/fresh";
import { Button, ConfirmDialog, DataTable, OutLink, Panel, Tag, type Tone } from "@sustenaut/ui";
import { useState } from "react";
import type { Client } from "./client";
import type { FleetRun, FleetRuns as Found, Start } from "./types";
import { day } from "./words";

/** GitHub's words and the engine's own, as a person says them; any other is shown as it is. */
const STATES: Record<string, [string, Tone]> = {
  dispatching: ["starting", "warning"],
  dispatched: ["starting", "warning"],
  queued: ["queued", "warning"],
  requested: ["queued", "warning"],
  pending: ["queued", "warning"],
  waiting: ["waiting for a person", "warning"],
  in_progress: ["running", "warning"],
  success: ["done", "success"],
  failure: ["failed", "danger"],
  "not-started": ["not started", "danger"],
  lost: ["lost", "danger"],
  timed_out: ["timed out", "danger"],
};
const OPEN = ["dispatching", "dispatched", "queued", "requested", "pending", "waiting", "in_progress"];
/** It has not ended. */
export const open = (start: Start) => OPEN.includes(start.state);

const WHY: Record<Start["kind"], string> = {
  time: "on time",
  change: "a file changed",
  person: "Run now",
  skip: "on time",
};

function schedule({ at, days, changed }: FleetRun): string {
  const times = at.length
    ? `${days.length ? days.map((d) => d[0].toUpperCase() + d.slice(1)).join(", ") : "Every day"} at ${at.join(", ")} UTC`
    : "";
  const files = changed.length ? `When ${changed.join(", ")} changes` : "";
  return [times, files].filter(Boolean).join(". ") || "Only when someone runs it";
}

export function FleetRuns({
  runs,
  client,
  answered,
}: {
  runs: FleetRun[];
  client: Client;
  answered: (now: Found) => void;
}) {
  const [asked, setAsked] = useState<FleetRun>();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ name: string; why: Refused }>();
  const go = async ({ name }: FleetRun) => {
    setBusy(true);
    setProblem(undefined);
    try {
      answered(await client.run(name));
    } catch (e) {
      setProblem({ name, why: refusal(e) });
    } finally {
      setBusy(false);
      setAsked(undefined);
    }
  };
  if (runs.length === 0) return <p className="m-0">No state repository declares a fleet run.</p>;
  return (
    <>
      {runs.map((run) => (
        <Panel key={run.name} eyebrow={schedule(run)} title={run.name}>
          {problem?.name === run.name && <RefusedCallout problem={problem.why} />}
          {run.description && <p className="m-0 max-w-prose">{run.description}</p>}
          <p className="m-0 text-sm text-muted">
            {run.next ? `Next: ${day(run.next)} (your time).` : "It has no next time."}
          </p>
          {/* At the left: what the button says while it waits would leave the page at its right edge. */}
          <span>
            <Button
              why={run.rows.some(open) ? `A run of ${run.name} is going: wait for it to end.` : ""}
              onClick={() => setAsked(run)}
            >
              Run {run.name} now
            </Button>
          </span>
          {run.rows.length === 0 ? (
            <p className="m-0 text-sm text-muted">Not started yet.</p>
          ) : (
            <DataTable
              caption={`The latest runs of ${run.name}`}
              columns={[
                { key: "at", header: "Started" },
                { key: "why", header: "Why" },
                { key: "by", header: "By" },
                { key: "state", header: "How it went", wrap: true },
              ]}
              rows={run.rows.map((r) => {
                const [words, tone] = STATES[r.state] ?? [r.state, "neutral"];
                return {
                  key: `${r.key} ${r.at}`,
                  at: <span className="whitespace-nowrap">{day(r.at)}</span>,
                  why: WHY[r.kind],
                  by: r.by === "schedule" ? "the schedule" : r.by,
                  state: (
                    <span className="inline-block min-w-52">
                      <Tag tone={tone}>{words}</Tag> {r.url && <OutLink href={r.url}>on GitHub</OutLink>} {r.why}
                    </span>
                  ),
                };
              })}
            />
          )}
        </Panel>
      ))}
      <ConfirmDialog
        open={asked !== undefined}
        title={asked && `Run ${asked.name} now?`}
        confirm="Run it now"
        busy={busy}
        onConfirm={() => void go(asked!)}
        onCancel={() => setAsked(undefined)}
      >
        <p className="m-0">
          It starts the workflow on GitHub, as at its own time. Its next time stays as it is, and the journal says that
          you started it.
        </p>
      </ConfirmDialog>
    </>
  );
}
