// Runs that ended, a row each: the whole row leads to the run's own page.
import { Tag, type Tone } from "@sustenaut/ui";
import { runAt } from "./client";
import type { Run, State } from "./types";
import { about, local } from "./words";

const TONES: Partial<Record<State, Tone>> = { failed: "danger", done: "success" };
export function EndedRun({ run }: { run: Run }) {
  return (
    <li className="relative flex flex-col gap-0.5 rounded-panel border border-rule bg-surface px-4 py-3 hover:outline-2 hover:outline-accent">
      <span className="flex flex-wrap items-center gap-2">
        <Tag tone={TONES[run.state] ?? "neutral"}>{local(run.step)}</Tag>
        {/* The whole row leads to the run. */}
        <a className="font-semibold text-ink after:absolute after:inset-0" href={runAt(run.id)}>
          {run.title}
        </a>
      </span>
      <span className="text-sm text-muted">{about(run)}</span>
      {run.why && (
        <span className={`text-sm ${run.state === "failed" ? "text-bad" : "text-muted"}`}>{local(run.why)}</span>
      )}
    </li>
  );
}

export const EndedRuns = ({ label, runs }: { label: string; runs: Run[] }) => (
  <ul aria-label={label} className="m-0 flex list-none flex-col gap-3 p-0">
    {runs.map((run) => (
      <EndedRun key={run.id} run={run} />
    ))}
  </ul>
);
