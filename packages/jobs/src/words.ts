// Times as the reader's own clock says them, and a job's question with what was given in its place.
import type { Ask, Job, Option, Run, Values } from "./types";

export const day = (at: string) =>
  new Date(at).toLocaleString([], {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
/** A step's time; a step that waits has none yet. */
export const clock = (at?: string) =>
  at && new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** The times an engine's sentence holds, on the reader's own clock. */
export const local = (said: string) => said.replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ/g, day);

/** What a step says, after the tier it goes in where there are several. */
export const stepSaid = ({ tier, said }: Run["steps"][number], tiers: number) =>
  [tier && tiers > 1 && `Tier ${tier}`, said && local(said)].filter(Boolean).join(": ");

/** A need's state in words, the same wherever a need is shown. */
export const needWords = (state: string) => ({ drift: "drifted", unknown: "not known" })[state] ?? state;

/** The options that stand with what was given so far. */
export const fitting = (options: Option[], values: Values) =>
  options.filter(({ of = {} }) => Object.entries(of).every(([name, value]) => values[name] === value));

/** What was given, with each choice that was left alone as it is now. */
export const settled = (asks: Ask[], values: Values): Values => ({
  ...values,
  ...Object.fromEntries(
    asks.flatMap((a) =>
      a.kind === "choice" && a.now && !values[a.name] ? [[a.name, a.now.values[String(values[a.now.by])] ?? ""]] : [],
    ),
  ),
});

/** `{name}` in the engine's words, as what was given under that name: a choice by its label. */
export const given = (said: string, asks: Ask[], values: Values) =>
  said.replace(/\{(\w+)\}/g, (_, name: string) => {
    const ask = asks.find((a) => a.name === name);
    const value = String(values[name] ?? "");
    return (ask?.kind === "choice" && fitting(ask.options, values).find((o) => o.value === value)?.label) || value;
  });

/** It has not ended, and will move by itself or by a person. */
export const going = ({ state }: Run) => state === "asked" || state === "running" || state === "waiting";

export const about = (run: Run) =>
  [
    `By ${run.by}, ${day(run.since)}${run.reason && `: ${run.reason}`}.`,
    run.decided &&
      `${run.decided.as === "approved" ? "Approved" : "Declined"} by ${run.decided.by}, ${day(run.decided.at)}.`,
    run.state === "waiting" && run.expected_end && `It can be decided until ${day(run.expected_end)}.`,
    run.ended_at && `Ended ${day(run.ended_at)}.`,
  ]
    .filter(Boolean)
    .join(" ");

/** Whether it runs on GitHub, where its `journal` is then its page. */
export const onGitHub = (run: Run) => run.journal.startsWith("https://github.com/");

/** Whether GitHub holds it until a person approves it there, which stays possible where the console
 *  offers to do it for them: a release wave. */
export const heldByGitHub = (run: Run) =>
  onGitHub(run) && run.state === "waiting" && (run.kind === "wave" || run.can.length === 0);

/** What is known of a job before it is asked: one value, or the few that are left to choose from. */
export type Within = Record<string, Values[string] | string[]>;

/** The job for one thing alone: each choice `values` names has that option only, or those. */
export const only = (job: Job, values: Within): Job => ({
  ...job,
  asks: job.asks.map((ask) =>
    ask.kind === "choice" && ask.name in values
      ? { ...ask, options: ask.options.filter((o) => [values[ask.name]].flat().includes(o.value)) }
      : ask,
  ),
});
