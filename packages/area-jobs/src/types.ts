// What the engine gives at /console/jobs and below: the jobs (`jobs/1`) and their runs (`operations/1`).

export type State = "asked" | "waiting" | "running" | "done" | "failed" | "stopped";

/** What was given for each thing a job asks, by its name. */
export type Values = Record<string, string | number | null>;

type Asked = { name: string; label: string; help: string };
export type Ask = Asked &
  (
    | {
        kind: "choice";
        /** An option may lower the `max` of another field. */
        options: { value: string; label: string; max: Record<string, number> }[];
      }
    | { kind: "number"; min: number; max: number; start: number }
    | { kind: "text"; max: number }
  );

export type Job = {
  id: string;
  title: string;
  help: string;
  words: string[];
  area: string;
  /** It changes nothing; it changes something; or it stops something for others too. */
  care: "reads" | "changes" | "danger";
  /** What Cancel does while it starts. */
  cancel: "undoes" | "none";
  /** When it runs by itself, in words, and its next time; "" for a job that never does. */
  when: string;
  next: string;
  /** Why it can't be started now. */
  blocked: string;
  asks: Ask[];
  /** `{name}` stands for what was given. */
  question: { title: string; lines: string[]; note: string; confirm: string };
};
export type Jobs = { jobs: Job[]; problem: string };

export type Run = {
  id: string;
  kind: string;
  area: string;
  /** The id of the job that it is a run of. */
  action: string;
  title: string;
  state: State;
  step: string;
  steps: { name: string; state: State; at?: string; said?: string }[];
  by: string;
  reason: string;
  since: string;
  expected_end: string | null;
  ended_at: string | null;
  why: string;
  /** What its standing means for others while it stands. */
  note: string;
  /** Its page on GitHub, or a path of the engine. */
  journal: string;
  can: { do: string; title: string }[];
};

/** What is under way in the engine, which a new version of it waits for: its kind, never whose. */
export type Hold = { kind: "wave" | "release" | "run" | "freeze" | "window"; id: string; state: string; since: string };

export type Runs = { operations: Run[]; holds: Hold[] };
