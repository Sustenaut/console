// One job's form, made from what the service says it asks, and its start followed until it stands.
import type { Refused } from "@console/contract";
import { refusal, RefusedCallout } from "@console/contract/fresh";
import { ActionForm, Callout, type ActionField } from "@sustenaut/ui";
import { useEffect, useRef, useState } from "react";
import type { Client } from "./client";
import { Going } from "./Going";
import { followed } from "./starting";
import type { Ask, Job, Run, Runs, Values } from "./types";
import { day, given } from "./words";

/** What a job asks, as the form's fields; a choice made may lower the most another takes. */
const fieldsOf =
  (asks: Ask[]) =>
  (values: Values): ActionField<Values>[] =>
    asks.map(({ name, label, help, ...ask }) => {
      const asked = { name, label, help: help || undefined };
      if (ask.kind === "choice") return { ...asked, kind: "choice", options: ask.options };
      if (ask.kind === "text")
        return {
          ...asked,
          check: (said: string) => (said.length > ask.max ? `Keep it to ${ask.max} characters.` : undefined),
        };
      const lowered = asks.flatMap((a) =>
        a.kind === "choice" ? (a.options.find((o) => o.value === values[a.name])?.max[name] ?? []) : [],
      );
      return { ...asked, kind: "number", min: ask.min, max: Math.min(ask.max, ...lowered) };
    });

/** What the form opens with: the only choice there is, and each number's usual value. */
const startOf = (asks: Ask[]): Values =>
  Object.fromEntries(
    asks.map((a) => [
      a.name,
      a.kind === "number" ? a.start : a.kind === "choice" && a.options.length === 1 ? a.options[0].value : "",
    ]),
  );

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
  runs,
  client,
  every,
  seen,
  started,
}: {
  job: Job;
  /** The runs there are, for the ones of this job that are going. Undefined until they are read. */
  runs?: Run[];
  client: Client;
  /** How long between two looks at what is starting, in milliseconds. */
  every: number;
  /** A newer answer came about the run, or about them all. */
  seen: (run: Run, all?: Runs) => void;
  /** It has started: it stands, runs, or ended already. */
  started: (run: Run) => void;
}) {
  const [problem, setProblem] = useState<Refused>();
  const [starting, setStarting] = useState<Run | true>();
  const [cancelled, setCancelled] = useState("");
  const here = useRef(false);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);
  const go = async (values: Values, signal: AbortSignal) => {
    setProblem(undefined);
    setCancelled("");
    setStarting(true);
    const tell = (run: Run, all?: Runs) => {
      setStarting(run);
      seen(run, all);
    };
    try {
      const first = await client.start(job.id, values);
      tell(first);
      const last = await followed(first, client, { signal, every, seen: tell, watched: () => here.current });
      if (!here.current) return;
      if (signal.aborted && last.state === "stopped")
        setCancelled(`${last.title} was cancelled. Nothing is left of it.`);
      else started(last);
    } finally {
      setStarting(undefined);
    }
  };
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
        start={startOf(job.asks)}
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
                doing: (typeof starting === "object" && starting.step) || "Asking the engine to start",
                stopping:
                  job.cancel === "undoes" ? "Cancelling. What was started ends first, then it is undone" : undefined,
              })
            : undefined
        }
        onSubmit={go}
        onRefused={(e) => setProblem(refusal(e))}
      />
    </>
  );
}
