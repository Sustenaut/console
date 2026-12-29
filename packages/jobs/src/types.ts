// What the engine gives at /console/jobs and below: the jobs (`jobs/1`) and their runs (`operations/1`).

export type State = "asked" | "waiting" | "running" | "done" | "failed" | "stopped";

/** What was given for each thing a job asks, by its name. */
export type Values = Record<string, string | number | null>;

export type Option = { value: string; label: string; max: Record<string, number>; of?: Record<string, string> };

type Asked = { name: string; label: string; help: string };
export type Ask = Asked &
  (
    | {
        kind: "choice";
        /** An option may lower the `max` of another field, and stands only while the fields it is
         *  `of` have those values. */
        options: Option[];
        /** What each value of the field `by` has now: the choice opens with it. */
        now?: { by: string; values: Record<string, string> };
      }
    | { kind: "number"; min: number; max: number; start: number }
    | { kind: "text"; max: number; optional?: boolean }
  );

/** What goes at one time, the biggest change first. */
export type Tier = {
  name: string;
  size: "breaking" | "new" | "fix";
  /** The newest released, "" before the first. */
  version: string;
  changes: { category: string; change: string }[];
}[];
export type Question = {
  title: string;
  lines: string[];
  note: string;
  confirm: string;
  /** What would go, one tier after the other. */
  tiers?: Tier[];
};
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
  /** `{name}` stands for what was given. Without a `title` it is not asked: the job starts at once. */
  question: Question;
  /** The engine makes the question from what was given and what is there now, so it is asked for. */
  asks_first?: boolean;
};
export type Jobs = { jobs: Job[]; problem: string };

/** Something a run may be asked now. */
export type Can = {
  do: string;
  title: string;
  /** What the press sends back, e.g. the plan it approves. */
  send?: Record<string, string>;
  /** Asked first. A `type` that is not empty is typed to confirm. */
  question?: { title: string; lines: string[]; confirm: string; type: string };
};

/** What a person decides on: a text, or what changes need by need. */
export type Plan = {
  text: string;
  /** The team whose members alone see it and decide. */
  group: string;
  /** One that does not heal is left to a person. */
  needs: { need: string; state: string; heals: boolean; change: string }[];
};

export type Run = {
  id: string;
  /** The repositories or packages it works on. */
  about: string[];
  kind: string;
  area: string;
  /** The id of the job that it is a run of. */
  action: string;
  /** The run that began it, which this one took the place of: a release wave's fleet run. Its address
   *  shows this one. */
  begun_by?: { id: string; action: string } | null;
  title: string;
  state: State;
  step: string;
  /** Steps with a `tier` go one tier after the other, those of a tier together. */
  steps: { name: string; state: State; at?: string; said?: string; tier?: number }[];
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
  can: Can[];
  /** While it waits for a person, and always on its own page. */
  plan?: Plan | null;
  /** Who said yes or no. */
  decided?: { as: "approved" | "declined"; by: string; at: string } | null;
};

/** What is under way in the engine, which a new version of it waits for: its kind, never whose. */
export type Hold = { kind: "wave" | "release" | "run" | "freeze" | "window"; id: string; state: string; since: string };

export type Runs = { operations: Run[]; holds: Hold[] };
