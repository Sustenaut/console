// Health inside the console, from the browser to two services: a stand-in observability that answers
// as its own /console/health does, to a traded token alone, and a stand-in engine for the jobs.
import type { Job, Run } from "@console/jobs";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { Given, Then, When, type DataTable } from "quickpickle";
import { expect } from "vitest";
import type {
  Backup,
  Runs,
  Card,
  Health,
  OneHealth,
  Outage,
  Signal,
  Sla,
  Slack,
  Slas,
  Times,
  Took,
  Trend,
  Try,
} from "../../packages/area-health/src/client";
import { names, service, type Asked } from "./serving";
import { signingIn, token } from "./trade.steps";

type World = {
  headers: Record<string, string>;
  services: Record<string, string>;
  traded: Asked["traded"];
  signIn: Asked["signIn"];
  stops: (() => void)[];
  health: Health;
  slas: Slas;
  /** What the SLAs are refused with. */
  noSlas?: string;
  /** What one service's page has besides what is open. */
  before: Signal[];
  chart: { status: number; body: unknown };
  runs: Run[];
  no?: { status: number; refused: string };
  /** What the engine says of notifier's units, and what it refuses that with. */
  walked: { unit: string; backup?: Backup | null }[];
  noWalk?: number;
  /** What the engine says notifier runs; none when its deploys can't go back. */
  ran?: Runs | null;
  /** How long notifier's deploys took, and what the engine refuses all times with. */
  times?: Times | null;
  noTimes?: number;
};

const [OWN, TRADED] = ["dana.access.token", "dana.for-observability"];
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString().replace(/\.\d+Z/, "Z");
const at = (name: string) => `Sustenaut/${name}`;

const signal = (about: string, title: string, more: Partial<Signal> = {}): Signal => ({
  rule: "service_down",
  subject: about,
  severity: "critical",
  started: ago(30),
  key: ago(30),
  ended: null,
  title,
  summary: "Checks failed three times in a row.",
  restore: "Check its needs, then heal it.",
  about,
  repository: at(about),
  chart: false,
  slack: { began: { state: "unknown" }, ended: more.ended ? { state: "unknown" } : null },
  phone: false,
  evidence: {},
  ...more,
});
const card = (name: string, signals: Signal[], more: Partial<Card> = {}): Card => ({
  name,
  repository: at(name),
  service: true,
  severity: signals[0].severity,
  since: signals[0].started,
  signals,
  ...more,
});

const job = (id: string, title: string, units: string[]): Job => ({
  id,
  title,
  help: "",
  words: [],
  area: "services",
  care: "reads",
  cancel: "none",
  when: "",
  next: "",
  blocked: "",
  asks: [
    { name: "reason", kind: "text", label: "Why", help: "", max: 200, optional: true },
    {
      name: "unit",
      kind: "choice",
      label: "Units",
      help: "",
      options: units.map((value) => ({ value, label: value.split(" ").at(-1)!, max: {} })),
    },
  ],
  question: { title: "", lines: [], note: "", confirm: "Start it" },
});
const JOBS = [
  job("needs.check", "Check a service's needs", [at("notifier app"), at("notifier worker"), at("notifier-old app")]),
  job("needs.heal", "Heal a service", [at("notifier app"), at("notifier worker")]),
  job("needs.other", "Something for storage alone", [at("storage app")]),
  { ...job("backup.drill", "Try a backup", [at("notifier app"), at("auth auth")]), area: "health" },
  { ...job("release.wave", "Release", [at("notifier")]), area: "releases" },
];
const healed = (more: Partial<Run>): Run => ({
  id: "heal:1",
  about: [at("notifier")],
  kind: "heal",
  area: "services",
  action: "needs.heal",
  title: "Heal notifier",
  state: "done",
  step: "Healed",
  steps: [],
  by: "dana@example.org",
  reason: "",
  since: ago(180),
  expected_end: null,
  ended_at: ago(170),
  why: "",
  note: "",
  journal: "",
  can: [],
  plan: null,
  decided: null,
  ...more,
});

const answer = (up: boolean) => ({ at: ago(3), up, detail: up ? "HTTP 200" : "HTTP 503, not 200" });
const tight = { tier: "tight", seconds: 600 };
const back = { ...tight, recovery: 1200 };
const sla = (name: string, more: Partial<Sla> = {}): Sla => ({
  name,
  repository: at(name),
  address: `https://${name}.example.org/`,
  uptime: back,
  senders: [],
  answer: answer(true),
  outages: [],
  ...more,
});
const outage = (began: number, minutes?: number): Outage => ({
  started: ago(began),
  ended: minutes === undefined ? null : ago(began - minutes),
  seconds: (minutes ?? began) * 60,
  back: (minutes ?? began) > 20 ? "missed" : minutes !== undefined && minutes <= 10 ? "met" : "unknown",
});
const slas = (): Slas => ({
  at: ago(0),
  days: 30,
  unanswered: [],
  services: [
    sla("auth", { outages: [outage(9000, 40), outage(20000, 32)] }),
    sla("data", { outages: [outage(9000, 5)], answer: answer(false) }),
    sla("notifier", {
      outages: [outage(30)],
      answer: answer(false),
      senders: [
        { name: "app", tier: "cycle", seconds: 300 },
        { name: "e2e", tier: "cycle", seconds: 300 },
        { name: "batch", tier: "quiet", seconds: null },
      ],
    }),
    sla("storage", { answer: null }),
    sla("worker", { uptime: null, address: "", answer: null, outages: null, senders: [{ ...tight, name: "queue" }] }),
  ],
  others: [{ name: "review", address: "https://review.example.org/", answer: answer(true) }],
});

function observability(world: World, what: string): { status: number; body: unknown } {
  const path = what.split(/[ ?]/)[1];
  if (path === "/console/health") return { status: 200, body: world.health };
  if (path === "/console/health/chart") return world.chart;
  if (path === "/console/health/slas")
    return world.noSlas ? { status: 503, body: { refused: world.noSlas } } : { status: 200, body: world.slas };
  const name = path.replace("/console/health/services/", "");
  const { services, watching, ended, ...known } = world.health;
  const its = services.find((s) => s.name === name);
  if (!its && !["auth", "data", "observability"].includes(name))
    return { status: 404, body: { refused: "no-such-service" } };
  const one: Omit<OneHealth, keyof typeof known> = {
    name,
    repository: its?.repository ?? at(name),
    service: its?.service ?? true,
    open: [...(its?.signals ?? []), ...watching.filter((s) => s.about === name)],
    ended: [...world.before, ...ended].filter((s) => s.about === name),
  };
  return { status: 200, body: { ...known, ...one } };
}
function engine(world: World, what: string): { status: number; body: unknown } {
  const path = what.split(/[ ?]/)[1];
  if (path === "/console/operations") return { status: 200, body: { format: "operations/1", operations: world.runs } };
  if (world.no && !(path.startsWith("/console/services/") && world.no.status !== 403))
    return { status: world.no.status, body: { refused: world.no.refused } };
  if (path === "/console/services")
    return world.noTimes
      ? { status: world.noTimes, body: { refused: "no" } }
      : {
          status: 200,
          body: { services: [{ repository: at("notifier"), times: world.times }, { repository: at("auth") }] },
        };
  if (path === "/console/jobs") return { status: 200, body: { jobs: JOBS, problem: "" } };
  if (path === `/console/services/${at("notifier")}`)
    return world.noWalk
      ? { status: world.noWalk, body: { refused: "no" } }
      : { status: 200, body: { walked: world.walked, runs: world.ran } };
  if (path === "/console/jobs/runs") return { status: 200, body: { operations: world.runs, holds: [] } };
  return { status: 404, body: {} };
}

Given("notifier is down and its database was not backed up, and storage has old errors", async (world: World) => {
  const evidence = {
    checks_failed: 5,
    log: "https://logs.example.org/notifier",
    sender_prefix: "x",
    rows: [1, 2],
  };
  const down = signal("notifier", "It does not answer", { chart: true, evidence });
  const old = signal("notifier", "Its database was not backed up", {
    rule: "backup_old",
    severity: "warning",
    started: ago(600),
  });
  const errors = signal("storage", "Errors in its log", { rule: "log_errors", severity: "warning" });
  world.health = {
    at: ago(0),
    sure: true,
    unanswered: [],
    ran: ago(4),
    lately: true,
    failed: [],
    told: true,
    services: [card("notifier", [down, old]), card("storage", [errors])],
    watching: [],
    ended: [],
  };
  const trend: Trend = {
    label: "Failed checks",
    threshold: 3,
    since: ago(90),
    until: ago(0),
    points: [0, 1, 5, 4].map((value, i) => ({ at: ago(90 - i * 30), value })),
  };
  Object.assign(world, {
    walked: [],
    noWalk: undefined,
    before: [],
    runs: [],
    slas: slas(),
    noSlas: undefined,
    chart: { status: 200, body: trend },
  });
  const { at: its, stop } = await service((what) => {
    const { status, body } = observability(world, what);
    return { status, body: JSON.stringify(body) };
  }, TRADED);
  world.stops.push(stop);
  world.traded = { observability: { at: its, scope: "for-observability" } };
  world.signIn = await signingIn(world, () => token(TRADED));
  world.headers = {
    "x-forwarded-email": "dana@example.org",
    "x-forwarded-groups": "observability,convergence",
    "x-forwarded-access-token": OWN,
  };
});
Given("the engine can check and heal notifier", async (world: World) => {
  const { at: its, stop } = await service((what) => {
    const { status, body } = engine(world, what);
    return { status, body: JSON.stringify(body) };
  }, OWN);
  world.stops.push(stop);
  world.services = { convergence: its };
});

const tried = (state: Try["state"], days: number, more: Partial<Try> = {}): Try => ({
  state,
  at: ago(days * 1440),
  by: "",
  run: "heal:9",
  why: "",
  backup: ago(days * 1440 + 90),
  until: ago(days * 1440 + 5),
  seconds: 154,
  ...more,
});
const backup = (more: Partial<Backup>, unit = "app"): Backup => ({
  every_days: 30,
  due: false,
  last: null,
  passed: null,
  job: { id: "backup.drill", values: { unit: at(`notifier ${unit}`) }, blocked: "" },
  ...more,
});
const good = tried("success", 26);
const BACKUPS: Record<string, Partial<Backup>> = {
  passed: { last: good, passed: good },
  "passed, with nothing written after it": { last: tried("success", 1, { until: "" }), passed: good },
  "passed, and little is known of it": { last: tried("success", 1, { until: "", backup: "", seconds: null }) },
  "failed after one that passed": { last: tried("failure", 1, { why: "a segment is missing" }), passed: good },
  "failed the first time": { last: tried("failure", 1, { why: "a segment is missing" }), due: true },
  "could not start": { last: tried("error", 1, { why: "that unit is frozen", run: "" }), passed: good },
  "is being tried": { last: tried("started", 0), passed: good },
  "was never tried": { due: true, every_days: 1 },
  "is not declared": { every_days: 0, job: null },
};
Given("notifier's backup {string}", (world: World, state: string) => {
  world.walked = [{ unit: "app", backup: backup(BACKUPS[state]) }, { unit: "worker", backup: null }, { unit: "old" }];
});
Given("two units of notifier have a database", (world: World) => {
  const [app, worker] = [backup(BACKUPS.passed), backup({}, "worker")];
  world.walked = [
    { unit: "app", backup: app },
    { unit: "worker", backup: worker },
  ];
});
Given("the engine refuses what it knows of notifier with {int}", (world: World, status: number) => {
  world.noWalk = status;
});
When("the try of notifier's backup fails", (world: World) => {
  world.walked = [{ unit: "app", backup: backup(BACKUPS["failed after one that passed"]) }];
  world.runs = [healed({ id: "heal:9", action: "backup.drill", title: "Try the backup: notifier", area: "health" })];
});
When("the engine answers {int} of notifier as the try ends", (world: World, status: number) => {
  world.noWalk = status;
  world.runs = [healed({ id: "heal:9", action: "backup.drill", title: "Try the backup: notifier", area: "health" })];
});
Given("the run that tries notifier's backup", (world: World) => {
  const run = { id: "heal:9", action: "backup.drill", title: "Try the backup: notifier", area: "health" };
  world.runs = [healed({ ...run, state: "running", step: "Restoring", ended_at: null })];
});
const [NEW, OLD] = [
  { commit: "eeeeeee111", subject: "Sell more", at: ago(50), image: "" },
  { commit: "ddddddd222", subject: "Paint it", at: ago(20), image: "" },
];
const ran = (more: Partial<Runs>): Runs => ({ now: NEW, state: "done", last: NEW, held: null, brings: "", ...more });
const RAN: Record<string, Runs> = {
  "well deployed": ran({}),
  "being deployed": ran({ state: "running", last: OLD }),
  "badly deployed": ran({ state: "failed", last: OLD }),
  "badly deployed, with none before": ran({ state: "failed", last: null }),
  "held at an earlier version": ran({ now: OLD, last: OLD, held: OLD, brings: "14 merges" }),
  "held at the image before a patch": ran({
    now: { ...NEW, image: "1a2b3c4" },
    last: NEW,
    held: { ...NEW, image: "1a2b3c4" },
  }),
  "held, level with main": ran({ now: OLD, last: OLD, held: OLD }),
  "never deployed": ran({ now: null, state: "", last: null }),
};
Given("notifier is {string}", (world: World, how: string) => {
  world.ran = RAN[how];
});
Given("notifier's deploys can't go back", (world: World) => {
  world.ran = null;
});
const BACK = { id: "repository-job:3", action: "repository.go-back", title: "Take notifier back to ddddddd" };
Given("a job takes notifier back", (world: World) => {
  world.runs = [healed({ ...BACK, state: "running", step: "Running on GitHub", ended_at: null })];
});
When("that job ends", (world: World) => {
  world.ran = RAN["held at an earlier version"];
  world.runs = [healed(BACK)];
});
const took = (minutes: string): Took => {
  const each = minutes
    .split(", ")
    .filter(Boolean)
    .map((m) => Number(m) * 60)
    .sort((a, b) => a - b);
  const longest = each.length ? { at: ago(90), seconds: each[each.length - 1], waited: 30 } : null;
  return { count: each.length, failed: 0, median: each[Math.floor(each.length / 2)] ?? null, longest };
};
Given(
  "notifier's deploys took {string} and its goings back {string} minutes",
  (world: World, deploys: string, returns: string) => {
    world.times = { deploys: took(deploys), returns: took(returns) };
  },
);
Given(
  "notifier's longest deploy took {int} minutes, {int} of them before it began",
  (world: World, minutes: number, waited: number) => {
    world.times = { deploys: took(`${minutes}`), returns: took("") };
    world.times.deploys.longest!.waited = waited * 60;
  },
);
Given("{int} deploy(s) and {int} goings back of notifier failed", (world: World, deploys: number, returns: number) => {
  world.times!.deploys.failed = deploys;
  world.times!.returns.failed = returns;
});
Given("the engine refuses the times with {int}", (world: World, status: number) => {
  world.noTimes = status;
});
Given("nothing is wrong", (world: World) => {
  world.health.services = [];
});
const unsure = (world: World, more: Partial<Health>) => Object.assign(world.health, { sure: false, ...more });
Given("BigQuery did not answer observability", (world: World) => unsure(world, { unanswered: ["bigquery"] }));
Given("storage did not answer observability", (world: World) =>
  unsure(world, { unanswered: ["storage"], ran: null, lately: false }),
);
Given("the rules never said that they ran", (world: World) => unsure(world, { ran: null, lately: false }));
Given("the rules ran hours ago", (world: World) => unsure(world, { ran: ago(300), lately: false }));
Given("the rule {string} could not run", (world: World, rule: string) =>
  unsure(world, { failed: [{ rule, summary: "Pages that are slow.", since: ago(60), why: "no such table" }] }),
);
Given("the rules don't run, a note about docs, and a problem of auth that ended", (world: World) => {
  const [stale, note] = [
    signal("observability", "The rules don't run", {
      rule: "evaluator_stale",
      restore: "Start the evaluator's job again.",
    }),
    signal("docs", "A new sender", { rule: "new_sender", severity: "info" }),
  ];
  unsure(world, {
    watching: [stale],
    services: [...world.health.services, card("docs", [note])],
    ended: [signal("auth", "It does not answer", { started: ago(60), ended: ago(35) })],
  });
});
Given("a problem of auth that took {int} minutes", (world: World, minutes: number) => {
  world.health.ended = [signal("auth", "It does not answer", { started: ago(minutes + 9), ended: ago(9) })];
});
Given("a heal of notifier stopped without saying at what", (world: World) => {
  world.runs = [healed({ state: "stopped", step: "" })];
});
Given("a problem of {string}, which is no service", (world: World, name: string) => {
  const its = signal(name, "Its page was not built", { repository: "" });
  world.health.services = [card(name, [its], { repository: "", service: false })];
});
Given("the chart is answered with nothing in it", (world: World) => {
  (world.chart.body as Trend).points = [];
});
Given("the chart is of four days", (world: World) => {
  (world.chart.body as Trend).since = ago(4 * 1440);
});
Then("the chart's ends name their days", async () => {
  const ends = (await chart()).nextElementSibling!.children;
  expect([...ends].map((it) => /^\w{3}, /.test(it.textContent!))).toEqual([true, true]);
});
Given("the chart is answered with a refusal", (world: World) => {
  world.chart = { status: 503, body: { refused: "BigQuery didn't answer." } };
});
Given("the chart is answered with no such signal", (world: World) => {
  world.chart = { status: 404, body: { refused: "no-such-signal" } };
});
Given("notifier was healed after an earlier problem", (world: World) => {
  world.before = [signal("notifier", "It does not answer", { started: ago(360), key: ago(360), ended: ago(160) })];
  world.runs = [healed({}), healed({ id: "heal:0", title: "Heal auth", about: [at("auth")] })];
});
const toldOf = (state: string, minutes: number): Slack =>
  state === "told" ? { state, at: ago(minutes) } : { state: state as "left_out" | "not_told" | "unknown" };
Given("Slack is {word} of what is wrong with notifier", (world: World, state: string) => {
  world.health.services[0].signals[0].slack = { began: toldOf(state, 26), ended: null };
});
Given("what is wrong with notifier pages a phone", (world: World) => {
  world.health.services[0].signals[0].phone = true;
});
Given(
  "an earlier problem of notifier, its start {word} and its end {word}",
  (world: World, start: string, end: string) => {
    const slack = { began: toldOf(start, 357), ended: toldOf(end, 158) };
    world.before = [
      signal("notifier", "It does not answer", { started: ago(360), key: ago(360), ended: ago(160), slack }),
    ];
  },
);
Given("what Slack was told can't be read", (world: World) => {
  world.health.told = false;
});
Given("notifier is being healed", (world: World) => {
  world.runs = [healed({ state: "running", step: "1 of 2 needs looked at", ended_at: null })];
});
Given("they hold the role {string} alone", (world: World, role: string) => {
  world.headers["x-forwarded-groups"] = role;
  world.no = { status: 403, refused: "needs-convergence" };
});
Given("the engine can't say which jobs there are: {string}", (world: World, refused: string) => {
  world.no = { status: 503, refused };
});

Given("BigQuery did not answer observability about the SLAs", (world: World) => {
  world.slas.unanswered = ["bigquery"];
  world.slas.others = [];
  for (const its of world.slas.services) Object.assign(its, { answer: null, outages: null });
});
Given("observability has no services yet", (world: World) => {
  world.slas.services = [];
});
Given("the SLAs are refused with {string}", (world: World, refused: string) => {
  world.noSlas = refused;
});
Given("notifier had {int} outages", (world: World, n: number) => {
  world.slas.services[2].outages = Array.from({ length: n }, (_, i) => outage(60 * (i + 1), 10));
});
Given("notifier's outages were {string} minutes long", (world: World, minutes: string) => {
  world.slas.services[2].outages = minutes
    .split(", ")
    .map((m, i) => (m === "so far" ? outage(15) : outage(600 * (i + 1), Number(m))));
});
Given("nobody has said how soon notifier is expected back", (world: World) => {
  world.slas.services[2].uptime = { ...back, recovery: null };
  for (const o of world.slas.services[2].outages!) o.back = null;
});
Given("notifier answers the probe though its outage lasts", (world: World) => {
  world.slas.services[2].answer = answer(true);
});
Given("nobody said that the last {int} outages of auth ended", (world: World, n: number) => {
  for (const its of world.slas.services[0].outages!.slice(-n))
    Object.assign(its, { ended: null, seconds: null, back: "unknown" });
});
Then("the SLAs are", async (_: World, table: DataTable) => {
  const rows = () => screen.getByRole("list", { name: "Services with an SLA" }).children;
  await waitFor(() => rows());
  // The date an outage began is left out: it differs with the day this runs.
  const said = [...rows()].map((it) => [
    ...[...it.firstElementChild!.children].map((part) => part.textContent!.replace(/(since|answer|Answered) .*/, "$1")),
    [...it.children]
      .slice(1)
      .map((part) => part.textContent)
      .join(" "),
  ]);
  expect(said).toEqual(table.raw().map((cells) => cells.filter((cell) => cell)));
});
Then("its outages are {string}", async (_: World, said: string) => {
  const its = (await list("Outages"))
    .getAllByRole("listitem")
    .map((it) => [...it.lastElementChild!.children].map((part) => part.textContent).join(" "));
  expect(its).toEqual(names(said));
});

const list = async (title: string) => within(await screen.findByRole("list", { name: title }));
const row = async (name: string) =>
  (await screen.findAllByRole("link", { name })).map((it) => it.closest("li")).find((it) => it)!;
Then("the services under {string} are {string}", async (_: World, title: string, said: string) => {
  expect((await list(title)).getAllByRole("link").map((it) => it.textContent)).toEqual(names(said));
});
Then("{string} is {string}, for {string}", async (_: World, name: string, severity: string, title: string) => {
  const its = within(await row(name));
  its.getByText(severity);
  its.getByText(title);
});
Then("{string} says {string}", async (_: World, name: string, said: string) => {
  await screen.findByText(name);
  const its = screen.queryByRole("list", { name }) ?? (await row(name));
  expect(its.textContent).toContain(said);
});
Then("the evidence is {string}", (_: World, said: string) => {
  const rows = [...screen.getByLabelText("Evidence").children].map((it) =>
    [...it.children]
      .map((part) => part.textContent?.replace(/, opens in a new tab$/, ""))
      .join(": ")
      .trim(),
  );
  expect(rows.join("; ")).toBe(said);
});
Then("the jobs offered are {string}", async (_: World, said: string) => {
  const offered = () =>
    within(screen.getByRole("heading", { name: "Bring it back" }).closest("section")!)
      .getAllByRole("button")
      .map((it) => it.textContent);
  await waitFor(() => expect(offered()).toEqual(names(said)));
});
Then("the form asks {string} with {string}", async (_: World, label: string, said: string) => {
  const select = await screen.findByRole("combobox", { name: label });
  const options = within(select).getAllByRole("option");
  expect(options.map((it) => it.textContent).filter((it) => names(said).includes(it))).toEqual(names(said));
  expect(select.textContent).not.toContain("notifier-old");
});

const chart = () => screen.findByRole("img", { name: /, against / });
const pointed = async () => (await chart()).closest("figure")!.querySelector("figcaption")!.lastElementChild!;
Then("the chart {string} has {int} points", async (_: World, name: string, points: number) => {
  const line = (await screen.findByRole("img", { name })).querySelector("polyline")!;
  expect(line.getAttribute("points")!.split(" ")).toHaveLength(points);
});
When("they point at the middle of the chart", async () => {
  const drawn = await chart();
  // jsdom lays nothing out: the chart is 1 wide there, so a share of it is a place on it.
  fireEvent.pointerMove(drawn, { clientX: 0.7 });
});
When("they point away from the chart", async () => {
  fireEvent.pointerLeave(await chart());
});
Then("the chart says {string}", async (_: World, value: string) => {
  expect((await pointed()).textContent).toMatch(new RegExp(`^\\d.*: ${value}$`));
});
Then("there is no chart, and nothing is said about it", async () => {
  await waitFor(() => expect(document.body.textContent).not.toContain("Reading what was measured"));
  expect(screen.queryByRole("img", { name: /, against / })).toBeNull();
  expect(document.body.textContent).not.toContain("no-such-signal");
});
Then("what happened is", async (_: World, table: DataTable) => {
  const said = async () =>
    (await list("What happened")).getAllByRole("listitem").map((it) => it.lastElementChild!.textContent);
  await waitFor(async () => expect(await said()).toEqual(table.raw().map(([it]) => it)));
});
