// The Runs tab: what goes on now, each with its steps and buttons; what holds the engine's deploys;
// and what ended, newest first, filtered by how it went and by job.
import { Field, FilterBar, Panel, Tag, inputClass, type Tone } from "@sustenaut/ui";
import { runAt, type Client } from "./client";
import { OneRun } from "./OneRun";
import type { Hold, Run, Runs, State } from "./types";
import { about, day, going, local } from "./words";

const HELD_BY: Record<Hold["kind"], string> = {
  wave: "A release wave",
  release: "A release",
  run: "A run",
  freeze: "A freeze",
  window: "An admin window",
};

/** What a new version of the engine waits for, since its restart would break it. */
function Deploys({ holds }: { holds: Hold[] }) {
  if (holds.length === 0) return null;
  return (
    <Panel eyebrow="Engine deploys" title="Held until what is under way ends">
      <p className="m-0 max-w-prose text-sm text-muted">
        A restart of the engine would break these. Its deploy waits for them to end.
      </p>
      <ul aria-label="Deploys are held by" className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
        {holds.map(({ kind, id, state, since }) => (
          <li key={`${kind} ${id}`} className="flex flex-wrap items-center gap-2">
            <Tag>{state}</Tag>
            <span className="font-semibold">{HELD_BY[kind]}</span>
            <span className="text-sm text-muted">since {day(since)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const TONES: Partial<Record<State, Tone>> = { failed: "danger", done: "success" };
const HOW: [string, string][] = [
  ["", "Any"],
  ["failed", "Failed"],
  ["done", "Done"],
  ["stopped", "Stopped"],
];

function Ended({ run }: { run: Run }) {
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

export function RunList({
  runs: { operations, holds },
  client,
  answered,
  how,
  job,
  onFilter,
}: {
  runs: Runs;
  client: Client;
  answered: (now: Run) => void;
  /** The filters: how it ended, and the job it is a run of; "" for any. */
  how: string;
  job: string;
  onFilter: (what: "how" | "of", value: string) => void;
}) {
  const now = operations.filter(going);
  const ended = operations.filter((r) => !going(r));
  const jobs = [...new Map(ended.map((r) => [r.action, r.kind === "wave" ? "Release waves" : r.title])).entries()];
  const shown = ended.filter((r) => (!how || r.state === how) && (!job || r.action === job));
  const choice = (label: string, what: "how" | "of", value: string, options: [string, string][]) => (
    <Field label={label}>
      <select className={inputClass} value={value} onChange={(e) => onFilter(what, e.target.value)}>
        {options.map(([id, words]) => (
          <option key={id} value={id}>
            {words}
          </option>
        ))}
      </select>
    </Field>
  );
  return (
    <>
      <h2 className="m-0 font-display text-lg font-extrabold">Now</h2>
      {now.length === 0 && <p className="m-0 text-muted">Nothing runs.</p>}
      {now.map((run) => (
        <OneRun key={run.id} run={run} client={client} href={runAt(run.id)} answered={answered} />
      ))}
      <Deploys holds={holds} />
      <h2 className="m-0 font-display text-lg font-extrabold">Before</h2>
      <FilterBar label="Filter the runs">
        {choice("How it went", "how", how, HOW)}
        {choice("Job", "of", job, [["", "Any"], ...jobs])}
      </FilterBar>
      {shown.length === 0 ? (
        <p className="m-0 text-muted">{ended.length ? "None went that way." : "None yet."}</p>
      ) : (
        <ul aria-label="Runs that ended" className="m-0 flex list-none flex-col gap-3 p-0">
          {shown.map((run) => (
            <Ended key={run.id} run={run} />
          ))}
        </ul>
      )}
    </>
  );
}
