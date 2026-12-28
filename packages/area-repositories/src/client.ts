// What the Repositories pages ask the engine: its /console/repositories (its repository_settings.py).
import type { Service } from "@console/contract";
import type { Values } from "@console/jobs";

/** What is on or off for a repository, in the order it is shown. */
export const SWITCHES = [
  {
    key: "board",
    title: "Graded on the board",
    help: "The release board grades its quality, security and delivery.",
    short: "graded",
  },
  {
    key: "protect",
    title: "Main is protected",
    help: "Its rules on GitHub are kept to what its own configuration asks for.",
    short: "protected",
  },
  {
    key: "govern",
    title: "Updated by the nightly",
    help: "It gets security fixes and newer tools by pull request. A package without this is in no release wave either.",
    short: "updated nightly",
  },
  {
    key: "queue",
    title: "Update merged by the nightly",
    help: "", // MERGED says it
    short: "merged nightly",
  },
  {
    key: "deploy",
    title: "Kept in place by the engine",
    help: "The engine checks what it runs every half hour, and puts back what is missing.",
    short: "kept in place",
  },
] as const;
/** Who merges the nightly's update once it is green, and why. */
export const MERGED = {
  setting: ["On", "It is switched on here. Whatever merging does there then happens at night."],
  package: ["On", "It only releases a package and deploys nothing, so this needs no switch."],
  person: ["Off", "A person merges it."],
  held: ["Off", "A person merges it for now, since merging applies Terraform."],
  nobody: ["Off", "It gets no update."],
  unknown: ["Not known", "The engine has not read this repository."],
} as const;
export type Switch = (typeof SWITCHES)[number]["key"];
export type Settings = Record<Switch, boolean> & {
  /** What it is grouped under, "" for nothing. */
  project: string;
  /** The names of the variables it is given on GitHub. */
  variables: string[];
};

export const LETTERS = ["A", "B", "C", "D", "E"] as const;
export type Letter = (typeof LETTERS)[number];
/** What the release board grades, in the order it is shown. */
export const SUBJECTS = [
  ["quality", "Quality"],
  ["security", "Security"],
  ["delivery", "Delivery"],
] as const;
export type Grade = {
  letter: Letter;
  /** What it started from, in words. */
  start: string;
  /** What took letters off, and how many. */
  took: { text: string; off: number }[];
};
export type Grades = Record<(typeof SUBJECTS)[number][0], Grade> & { overall: Letter };

export type Nightly = {
  /** What the last nightly's job did there, "" when it had none. */
  state: "" | "running" | "failed" | "done";
  url: string;
  /** The nightly's pull requests that are open. */
  pulls: { number: number; title: string; url: string }[];
};

export type Repository = {
  repository: string;
  settings: Settings;
  merged_by: keyof typeof MERGED;
  /** The engine has read it: without that, it knows only the settings. */
  read: boolean;
  private: boolean;
  /** The newest released, "" for none. */
  version: string;
  /** What main is at. */
  commit: string;
  subject: string;
  pushed: string;
  /** The jobs that fit it. */
  jobs: { id: string; values: Values }[];
  /** The release board's, null for a repository it doesn't grade. */
  grades?: Grades | null;
  /** Missing from an engine that is older than this page. */
  nightly?: Nightly;
};
export type Repositories = { repositories: Repository[]; problem: string };

/** One change to a repository's settings; null where it was not in the file. */
export type Change = {
  sha: string;
  url: string;
  at: string;
  title: string;
  before: Settings | null;
  after: Settings | null;
};
export type Changes = { changes: Change[]; problem: string };

export const nameOf = (repository: string) => repository.split("/")[1];
export const pageOf = (repository: string) => `/repositories/${repository}`;

export const clientOf = ({ get }: Service) => ({
  all: () => get<Repositories>(""),
  changes: (repository: string) => get<Changes>(`/${repository}/changes`),
});

/** The job that changes a repository's settings (the engine's settings_changes.py). */
export const SETTINGS = "repositories.settings";
const CHANGED_HERE = ["board", "protect", "govern", "queue"] as const;

/** What puts a change back, as that job's form takes it: only what this change made, and only where it
 *  still differs from what there was. Undefined when nothing is left to put back. */
export function backTo({ before, after, title }: Change, now: Settings, projects: string[]): Values | undefined {
  if (!before || !after) return undefined;
  const fill: Values = Object.fromEntries(
    CHANGED_HERE.filter((key) => before[key] !== after[key] && now[key] !== before[key]).map((key) => [
      key,
      before[key] ? "on" : "off",
    ]),
  );
  const was = before.project;
  if (was !== after.project && was !== now.project)
    Object.assign(
      fill,
      !was ? { project: "-" } : projects.includes(was) ? { project: was } : { project: "+", name: was },
    );
  return Object.keys(fill).length ? { ...fill, reason: `Put back: ${title}`.slice(0, 200) } : undefined;
}

const list = new Intl.ListFormat("en-GB");
const sentence = (said: string) => said[0].toUpperCase() + said.slice(1);

/** What is on, in one line. */
export const on = ({ settings, merged_by }: Repository) =>
  sentence(
    list.format(
      SWITCHES.filter(({ key }) => (key === "queue" ? MERGED[merged_by][0] === "On" : settings[key])).map(
        (it) => it.short,
      ),
    ) || "nothing is switched on",
  );

/** What a change did, a line each. */
export function differences({ before, after }: Pick<Change, "before" | "after">): string[] {
  if (!after) return ["Taken off the list"];
  const out = before ? [] : ["Put on the list"];
  if ((before?.project ?? "") !== after.project)
    out.push(`Project: ${before?.project || "none"} → ${after.project || "none"}`);
  const word = (it: boolean) => (it ? "on" : "off");
  for (const { key, title } of SWITCHES)
    if ((before?.[key] ?? false) !== after[key]) out.push(`${title}: ${word(!after[key])} → ${word(after[key])}`);
  return out.length ? out : ["A variable's value or name"];
}
