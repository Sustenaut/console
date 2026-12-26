// What the engine gives at /console/maintenance and below (its maintenance.py).

export type StepState = "asked" | "waiting" | "running" | "done" | "failed" | "stopped";

/** A freeze or an admin window: what it is, and how far. */
export type Piece = {
  id: string;
  kind: "freeze" | "window";
  /** Its id in the paths that end it. */
  ref: string;
  title: string;
  repository: string;
  what: string;
  state: StepState;
  step: string;
  steps: { name: string; state: StepState; at?: string; said?: string }[];
  by: string;
  reason: string;
  since: string;
  expected_end: string;
  ended_at: string | null;
  why: string;
  /** What ends it now; "" while nothing may. */
  end: "close" | "unfreeze" | "";
  /** It is still being opened or frozen, and may be cancelled. */
  cancel: boolean;
  /** It ran over its end. */
  past: boolean;
};

/** What may be frozen: the state repositories' freezes.json. */
export type Declared = {
  repository: string;
  what: string;
  unit: string;
  workflow: string;
  max_minutes: number;
  /** It has an admin tunnel, so an admin window can be opened. */
  window: boolean;
};

/** What is under way in the engine, which a new version of it waits for: its kind, never whose. */
export type Hold = { kind: "wave" | "release" | "run" | "freeze" | "window"; id: string; state: string; since: string };

export type Freezes = {
  declared: Declared[];
  current: Piece | null;
  ended: Piece[];
  problem: string;
  holds: Hold[];
};

export type Start = {
  key: string;
  /** What started it: its time, a changed file, or a person; or its time was let go by. */
  kind: "time" | "change" | "person" | "skip";
  slot: string;
  by: string;
  at: string;
  state: string;
  url: string;
  why?: string;
};

export type FleetRun = {
  name: string;
  description: string;
  workflow: string;
  inputs: Record<string, string>;
  /** Times of the day, in UTC. */
  at: string[];
  days: string[];
  changed: string[];
  late_after_minutes: number;
  next: string;
  rows: Start[];
};

export type FleetRuns = { runs: FleetRun[]; problem: string };

export type Terms = { repository: string; minutes: number; reason: string };
