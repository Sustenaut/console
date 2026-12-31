// One job's form, made from what the service says it asks, and its start followed until it stands.
import type { Refused } from "@console/contract";
import { refusal, RefusedCallout } from "@console/contract/fresh";
import { ActionForm, Callout, ConfirmDialog, type ActionField } from "@sustenaut/ui";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import type { Client } from "./client";
import { Going } from "./Going";
import { followed } from "./starting";
import { Tiers } from "./Tiers";
import type { Ask, Job, Option, Question, Run, Runs, Values } from "./types";
import { day, fitting, given, settled } from "./words";

/** A choice whose options depend on another field. The only one there is stands chosen, as it does when
 *  the form opens; one that no longer fits is dropped, and the person chooses again. */
function Depending({
  value,
  onChange,
  options,
  ...rest
}: Omit<ComponentProps<"select">, "value" | "onChange"> & {
  value: string;
  onChange: (value: string) => void;
  options: Option[];
}) {
  const fits = options.some((o) => o.value === value) ? value : options.length === 1 ? options[0].value : "";
  useEffect(() => {
    if (fits !== value) onChange(fits);
  }, [fits, value, onChange]);
  return (
    <select {...rest} aria-required value={fits} disabled={!options.length} onChange={(e) => onChange(e.target.value)}>
      {!fits && <option value="">{options.length ? "Choose one" : "Choose what is above first"}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/** A choice that shows what there is now until the person makes another. One made for one thing is not
 *  carried over to the next that is chosen above. */
function AsNow({
  of,
  now,
  value,
  onChange,
  options,
  ...rest
}: Omit<ComponentProps<"select">, "value" | "onChange"> & {
  /** What is chosen in the field above, "" for nothing yet. */
  of: string;
  now?: string;
  value: string;
  onChange: (value: string) => void;
  options: Option[];
}) {
  const before = useRef(of);
  useEffect(() => {
    if (before.current !== of) onChange("");
    before.current = of;
  }, [of, onChange]);
  return (
    <select
      {...rest}
      aria-required
      value={value || (now ?? "")}
      disabled={now === undefined}
      onChange={(e) => onChange(e.target.value)}
    >
      {now === undefined && <option value="">Choose what is above first</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/** What a job asks, as the form's fields; a choice made may lower the most another takes. */
const fieldsOf =
  (asks: Ask[]) =>
  (values: Values): ActionField<Values>[] =>
    asks.map(({ name, label, help, ...ask }) => {
      const asked = { name, label, help: help || undefined };
      if (ask.kind === "choice" && ask.now) {
        const of = String(values[ask.now.by] ?? "");
        const now = ask.now.values[of];
        return {
          ...asked,
          optional: true, // left alone, it stays as it is
          kind: "own",
          draw: ({ value, onChange }) => (
            <AsNow of={of} now={now} value={String(value)} onChange={onChange} options={ask.options} />
          ),
        };
      }
      if (ask.kind === "choice" && ask.options.some((o) => o.of))
        return {
          ...asked,
          kind: "own",
          draw: ({ value, onChange }) => (
            <Depending value={String(value)} onChange={onChange} options={fitting(ask.options, values)} />
          ),
        };
      if (ask.kind === "choice") return { ...asked, kind: "choice", options: ask.options };
      if (ask.kind === "text")
        return {
          ...asked,
          optional: ask.optional,
          check: (said: string) => (said.length > ask.max ? `Keep it to ${ask.max} characters.` : undefined),
        };
      const lowered = asks.flatMap((a) =>
        a.kind === "choice" ? (a.options.find((o) => o.value === values[a.name])?.max[name] ?? []) : [],
      );
      return { ...asked, kind: "number", min: ask.min, max: Math.min(ask.max, ...lowered) };
    });

/** What the form opens with: the only choice there is, and each number's usual value; or what the page
 *  fills in. */
const startOf = (asks: Ask[], fill: Values): Values => ({
  ...Object.fromEntries(
    asks.map((a) => [
      a.name,
      a.kind === "number" ? a.start : a.kind === "choice" && a.options.length === 1 ? a.options[0].value : "",
    ]),
  ),
  ...fill,
});

/** The person left the question: the form stays as it was filled in. */
const LEFT = Symbol("left");

/** When it runs by itself. */
export function When({ job }: { job: Job }) {
  if (!job.when) return null;
  return (
    <p className="m-0 text-sm text-muted">
      {job.when}. {job.next && `Next: ${day(job.next)} (your time).`}
    </p>
  );
}

export function StartJob({
  job,
  fill = {},
  runs,
  client,
  every,
  seen,
  started,
  refused,
}: {
  job: Job;
  /** What the form opens with, for the fields the page knows. Read once. */
  fill?: Values;
  /** The runs there are, for the ones of this job that are going. Undefined until they are read. */
  runs?: Run[];
  client: Client;
  /** How long between two looks at what is starting, in milliseconds. */
  every: number;
  /** A newer answer came about the run, or about them all. */
  seen: (run: Run, all?: Runs) => void;
  /** It has started: it stands, runs, or ended already. */
  started: (run: Run) => void;
  /** It would not start: what the job offers may have changed. */
  refused: () => void;
}) {
  const [problem, setProblem] = useState<Refused>();
  const [starting, setStarting] = useState<Run | true>();
  const [cancelled, setCancelled] = useState("");
  const [asked, setAsked] = useState<{ question: Question; answer: (yes: boolean) => void }>();
  const here = useRef(false);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);
  const go = async (values: Values, signal: AbortSignal, shown?: string) => {
    setProblem(undefined);
    setCancelled("");
    setStarting(true);
    const tell = (run: Run, all?: Runs) => {
      setStarting(run);
      seen(run, all);
    };
    try {
      const { run: first, left } = await client.start(job.id, values, shown);
      tell(first);
      if (left) return; // the browser is on its way to GitHub, which leads back to the run
      const last = await followed(first, client, { signal, every, seen: tell, watched: () => here.current });
      if (!here.current) return;
      if (signal.aborted && last.state === "stopped")
        setCancelled(`${last.title} was cancelled. Nothing is left of it.`);
      else started(last);
    } finally {
      setStarting(undefined);
    }
  };
  /** The engine is asked for the question first, where it makes one of what is there now. */
  const submit = async (given: Values, signal: AbortSignal) => {
    const values = settled(job.asks, given);
    if (!job.asks_first) return go(values, signal);
    setProblem(undefined);
    setCancelled("");
    const { question, seen } = await client.question(job.id, values);
    try {
      if (!(await new Promise<boolean>((answer) => setAsked({ question, answer })))) throw LEFT;
      await go(values, signal, seen);
    } finally {
      setAsked(undefined);
    }
  };
  // Refused for what the job itself now says it waits for: that is said once, and goes when the wait ends.
  if (problem && !problem.lines.length && problem.message === job.blocked) setProblem(undefined);
  const doing = (typeof starting === "object" && starting.step) || "Asking the engine to start";
  const words = (said: string, values: Values) => given(said, job.asks, values);
  return (
    <>
      <When job={job} />
      {!starting &&
        (job.blocked ? (
          <Callout tone="warning">
            {job.blocked}
            <Going job={job.id} runs={runs} />
          </Callout>
        ) : (
          <Going job={job.id} runs={runs} />
        ))}
      <RefusedCallout problem={problem} />
      {cancelled && (
        <div role="status">
          <Callout>{cancelled}</Callout>
        </div>
      )}
      <ActionForm<Values>
        title={job.title}
        help={job.help}
        start={startOf(job.asks, fill)}
        fields={fieldsOf(job.asks)}
        submit={job.question.confirm}
        blocked={starting ? undefined : job.blocked || undefined}
        ask={
          job.question.title
            ? (values) => ({
                title: words(job.question.title, values),
                lines: job.question.lines.map((line) => words(line, values)),
                note: job.question.note && words(job.question.note, values),
                confirm: job.question.confirm,
                doing,
                stopping:
                  job.cancel === "undoes" ? "Cancelling. What was started ends first, then it is undone" : undefined,
              })
            : undefined
        }
        onSubmit={submit}
        onRefused={(e) => {
          if (e === LEFT) return;
          setProblem(refusal(e));
          refused();
        }}
      />
      <ConfirmDialog
        open={asked !== undefined}
        title={asked?.question.title}
        confirm={asked?.question.confirm ?? ""}
        busy={starting !== undefined}
        doing={doing}
        onConfirm={() => asked?.answer(true)}
        onCancel={() => asked?.answer(false)}
      >
        <ul className="m-0 flex list-disc flex-col gap-1 pl-5">
          {asked?.question.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        {asked?.question.tiers && <Tiers of={asked.question.tiers} />}
        <p className="m-0 text-sm text-muted">{asked?.question.note}</p>
      </ConfirmDialog>
    </>
  );
}
