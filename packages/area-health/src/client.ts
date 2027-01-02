// What the Health pages ask observability: its /console/health (its page/health.py).
import type { Service } from "@console/contract";
import type { Job, Within } from "@console/jobs";

export type Severity = "critical" | "warning" | "info";
/** Whether Slack was told: when, not since no route posts it, not yet, or nobody knows any more. */
export type Slack = { state: "told"; at: string } | { state: "left_out" | "not_told" | "unknown" };
export type Signal = {
  rule: string;
  subject: string;
  severity: Severity;
  started: string;
  /** With the rule and the subject, what names it. */
  key: string;
  ended: string | null;
  /** What is wrong, in a few words; it may say "it" of what it is `about`. */
  title: string;
  /** What its rule finds. */
  summary: string;
  /** What brings it back, in words. */
  restore: string;
  /** The service it is about, or what else its subject names. */
  about: string;
  /** Whose jobs can bring it back, "" for none. */
  repository: string;
  /** What the rule measures can be charted. */
  chart: boolean;
  /** What the notifier told Slack of its start, and of its end once it has one. */
  slack: { began: Slack; ended: Slack | null };
  /** Cloud Monitoring is set to page a phone for it. */
  phone: boolean;
  evidence: Record<string, unknown>;
};

/** Whether what is said here is all there is. */
export type Known = {
  at: string;
  /** Nothing is missing: an empty list then means that nothing is wrong. */
  sure: boolean;
  /** Which of them didn't answer. */
  unanswered: string[];
  /** When the rules last ran, and whether that is lately. */
  ran: string | null;
  lately: boolean;
  /** What the notifier told Slack could be read. */
  told: boolean;
  /** The rules that could not run then. */
  failed: { rule: string; summary: string; since: string; why: string }[];
};
export type Card = {
  name: string;
  repository: string;
  /** It is a service, and no other thing that a signal names. */
  service: boolean;
  severity: Severity;
  since: string;
  signals: Signal[];
};
export type Health = Known & { services: Card[]; watching: Signal[]; ended: Signal[] };
export type OneHealth = Known & {
  name: string;
  repository: string;
  service: boolean;
  open: Signal[];
  ended: Signal[];
};
export type Trend = {
  label: string;
  /** Where the rule says that something is wrong. */
  threshold: number;
  since: string;
  until: string;
  points: { at: string; value: number }[];
};

/** How soon a failure is noticed, by its SLA; none when nobody watches for it. */
export type Promised = { tier: string; seconds: number | null };
/** What the uptime probe got from a site last. */
export type Answer = { at: string; up: boolean; detail: string };
export type Outage = {
  started: string;
  ended: string | null;
  /** How much of it lies in the days shown; none when nobody said that it ended, though it has. */
  seconds: number | null;
  /** Whether the service was back in the time it is expected in. Its record begins after the
   * failure did, so it can be too close to tell; none when no time is given. */
  back: "met" | "missed" | "unknown" | null;
};
export type Sla = {
  name: string;
  repository: string;
  address: string;
  /** None for a service that has no site to ask. */
  uptime: (Promised & { recovery: number | null }) | null;
  senders: (Promised & { name: string })[];
  /** None when it was not probed lately, or never is. */
  answer: Answer | null;
  /** The newest first; none when they are not known, or the site is not asked. */
  outages: Outage[] | null;
};
export type Slas = {
  at: string;
  /** How many days the outages are of. */
  days: number;
  unanswered: string[];
  services: Sla[];
  /** Sites that are asked and have no SLA. */
  others: { name: string; address: string; answer: Answer }[];
};

/** A name as an address has it; a repository's keeps its slash. */
const named = (name: string) => name.split("/").map(encodeURIComponent).join("/");
export const pageOf = (name: string) => `/health/${named(name)}`;
/** The name a page's address holds; one that is written wrongly stands as it is. */
export function nameIn(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

export const clientOf = ({ get }: Service) => ({
  now: () => get<Health>(""),
  one: (name: string) => get<OneHealth>(`/services/${named(name)}`),
  slas: () => get<Slas>("/slas"),
  trend: ({ rule, key, subject }: Signal) =>
    get<Trend>(`/chart?${new URLSearchParams({ rule, started: key, subject }).toString()}`),
});

/** One try of a backup: restored beside the live database, checked and deleted. */
export type Try = {
  state: "started" | "success" | "failure" | "error";
  at: string;
  /** Who asked, "" for the engine itself. */
  by: string;
  /** Its run, "" for one that could not start. */
  run: string;
  why: string;
  /** When the base backup was made. */
  backup: string;
  /** The last thing written that the copy has, "" for nothing since the base backup. */
  until: string;
  seconds: number | null;
};
export type Backup = {
  /** How often the engine tries it by itself, 0 for never. */
  every_days: number;
  due: boolean;
  last: Try | null;
  passed: Try | null;
  /** What tries it now; none when no state repository declares it. */
  job: { id: string; values: { unit: string }; blocked: string } | null;
};
/** The backups of a repository's units that have a database, from the engine's own /console/services. */
export const backupsOf =
  ({ get }: Service) =>
  (repository: string) =>
    get<{ walked: { unit: string; backup?: Backup | null }[] }>(`/${named(repository)}`).then(({ walked }) =>
      walked.flatMap(({ unit, backup }) => (backup ? [{ unit, backup }] : [])),
    );

/** A commit that was deployed, and when; and the start of its image's digest where that commit ran more than one. */
export type Version = { commit: string; subject: string; at: string; image?: string };
/** What a repository's units run, as its deploys are recorded on GitHub. */
export type Runs = {
  /** What the newest deploy put there; none before the first. */
  now: Version | null;
  /** How that deploy went; it is what runs only when `done`. */
  state: "" | "running" | "done" | "failed";
  /** The last version known to work. */
  last: Version | null;
  /** What it went back to, and since when it is held there. */
  held: Version | null;
  /** What deploying main again would bring while it is held, such as "14 merges". */
  brings: string;
};
/** What a repository runs, from the engine's own /console/services; none when its deploys can't go back. */
export const runsOf =
  ({ get }: Service) =>
  (repository: string) =>
    get<{ runs?: Runs | null }>(`/${named(repository)}`);

/** How long the newest ten of its deploys took, or of its goings back, in seconds. */
export type Took = {
  count: number;
  /** How many failed among them; they are in no other number. */
  failed: number;
  median: number | null;
  longest: {
    at: string;
    seconds: number;
    /** How much of it went by before the first unit began to roll out. */
    waited: number;
  } | null;
};
export type Times = { deploys: Took; returns: Took };
/** The times of each repository whose deploys say them, from the engine's own /console/services. */
export const timesOf =
  ({ get }: Service) =>
  () =>
    get<{ services: { repository: string; times?: Times | null }[] }>("").then(
      ({ services }) => new Map(services.flatMap(({ repository, times }) => (times ? [[repository, times]] : []))),
    );

/** What a job is called on the page of the one service it is for. */
const CALLED: Record<string, string> = { "needs.check": "Check its needs", "needs.heal": "Heal what is missing" };

/** The jobs that can bring a service back: the engine's own for services that offer its repository, or
 *  a unit of it ("OWNER/NAME UNIT"). With several units the job's form asks which. */
export function restoring(jobs: Job[], repository: string) {
  const its = (value: string) => value === repository || value.startsWith(`${repository} `);
  const out: { id: string; values: Within; title?: string }[] = [];
  for (const { id, area, asks } of repository ? jobs : [])
    for (const ask of area === "services" ? asks : []) {
      const found = ask.kind === "choice" ? ask.options.map((o) => o.value).filter(its) : [];
      if (found.length) out.push({ id, values: { [ask.name]: found }, title: CALLED[id] });
    }
  return out;
}
