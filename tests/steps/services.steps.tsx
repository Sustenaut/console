// Services and Approvals inside the console, from the browser to the engine: a stand-in engine that
// does what the engine's own /console/services and /console/jobs paths do for a check and a heal.
import type { Job, Run } from "@console/jobs";
import { screen, waitFor, within } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";
import { Given, Then, When } from "quickpickle";
import { expect } from "vitest";
import type { Need, NeedState, One, Unit } from "../../packages/area-services/src/client";
import { names, service } from "./serving";

type World = {
  user: ReturnType<typeof userEvent.setup>;
  headers?: Record<string, string>;
  services: Record<string, string>;
  stops: (() => void)[];
  asked: string[];
  all: One[];
  problem: string;
  runs: Run[];
  no?: string;
};

const ME = "dana@example.org";
const NOTIFIER = "Sustenaut/notifier";
const now = () => new Date().toISOString();

const need = (id: string, state: NeedState, more: Partial<Need> = {}): Need => ({
  id,
  state,
  heals: true,
  at: now(),
  found: `${id} is ${state}`,
  details: [],
  fix: "",
  ...more,
});
const unit = (repository: string, name: string, needs: Need[]): Unit => ({
  unit: name,
  walk: { at: "2026-12-26T09:00:00Z", by: "schedule", seconds: 3, commit: "0123456789abcdef" },
  needs,
  jobs: ["needs.check", "needs.heal"].map((id) => ({ id, values: { unit: `${repository} ${name}` }, blocked: "" })),
});
const one = (repository: string, walked: Unit[], units = walked.map((u) => u.unit)): One => ({
  repository,
  walked,
  units: units.map((name) => {
    const found = walked.find((u) => u.unit === name);
    const counts: One["units"][number]["counts"] = {};
    for (const { state } of found?.needs ?? []) counts[state] = (counts[state] ?? 0) + 1;
    return { unit: name, counts, at: found?.walk.at ?? "" };
  }),
  failure: "",
  tried_at: now(),
});
const wanted = () => [
  need("k8s.namespace:notifier", "ready"),
  need("admin:tunnel", "unknown", { heals: false, fix: "Look from a laptop" }),
  need("k8s.secret:mail", "missing", { details: ["the key SMTP_PASSWORD"] }),
  need("pg.database:notifier", "ready"),
];

const run = (id: string, title: string, more: Partial<Run>): Run => ({
  id,
  about: [NOTIFIER],
  kind: id.split(":")[0],
  area: "services",
  action: `needs.${id.split(":")[0]}`,
  title,
  state: "running",
  step: "",
  steps: [],
  by: ME,
  reason: "",
  since: now(),
  expected_end: null,
  ended_at: null,
  why: "",
  note: "",
  journal: "/approvals/1",
  can: [],
  plan: null,
  decided: null,
  ...more,
});
const checking = () =>
  run("check:1", "Check notifier", {
    step: "0 of 2 needs looked at",
    steps: [
      { name: "k8s.secret:mail", state: "running" },
      { name: "pg.database:notifier", state: "waiting" },
    ],
  });
const waiting = () =>
  run("heal:1", "Heal notifier", {
    state: "waiting",
    step: "Waits for approval",
    expected_end: now(),
    steps: [{ name: "k8s.secret:mail", state: "waiting" }],
    plan: {
      text: "",
      group: "",
      needs: [
        { need: "k8s.secret:mail", state: "missing", heals: true, change: "k8s.secret:mail is missing" },
        { need: "admin:tunnel", state: "unknown", heals: false, change: "" },
      ],
    },
    can: [
      { do: "approve", title: "Approve", send: { plan: "key1" } },
      { do: "decline", title: "Decline", send: { plan: "key1" } },
    ],
  });
const decided = (as: "approved" | "declined", by = ME) => ({ decided: { as, by, at: now() } });
const healing = (): Partial<Run> => ({
  ...decided("approved"),
  state: "running",
  step: "0 of 1 needs looked at",
  expected_end: null,
  steps: [{ name: "k8s.secret:mail", state: "running" }],
  can: [
    {
      do: "stop",
      title: "Stop",
      send: {},
      question: {
        title: "Stop this run?",
        lines: ["What has not started never starts."],
        confirm: "Stop it",
        type: "",
      },
    },
  ],
});

function answer(world: World, what: string): { status?: number; body: unknown } | undefined {
  const [method, path] = what.split(/[ ?]/);
  if (world.no && (method === "POST" || path.endsWith("/walks"))) return { status: 409, body: { refused: world.no } };
  if (path === "/console/operations") return { body: { format: "operations/1", operations: world.runs } };
  if (path === "/console/jobs/runs") return { body: { operations: world.runs, holds: [] } };
  if (path === "/console/jobs") {
    const job: Job = {
      id: "needs.check",
      title: "Check a service's needs",
      help: "It changes nothing.",
      words: [],
      area: "services",
      care: "reads",
      cancel: "none",
      when: "",
      next: "",
      blocked: "",
      asks: [
        {
          name: "unit",
          kind: "choice",
          label: "Of",
          help: "",
          options: [{ value: `${NOTIFIER} notifier`, label: "notifier", max: {} }],
        },
      ],
      question: { title: "", lines: [], note: "", confirm: "Check it" },
    };
    return { body: { jobs: [job], problem: "" } };
  }
  if (path === "/console/services") return { body: { services: world.all, problem: world.problem } };
  if (path.endsWith("/walks"))
    return { body: { walks: path.includes("notifier") ? [{ hash: "abc1", at: now(), by: "schedule" }] : [] } };
  if (path.endsWith("/walks/abc1"))
    return { body: unit(NOTIFIER, "notifier", [need("k8s.secret:mail", "drift", { fix: "" })]) };
  const found = world.all.find((s) => path === `/console/services/${s.repository}`);
  if (found) return { body: found };

  const begun = (it: Run) => {
    world.runs.unshift(it);
    return { body: { run: it } };
  };
  if (path === "/console/jobs/needs.check/start") return begun(checking());
  if (path === "/console/jobs/needs.heal/start" || path.endsWith("/heal")) return begun(waiting());
  const it = world.runs.find((r) => path.startsWith(`/console/jobs/runs/${r.id}`));
  if (!it) return undefined;
  if (path.endsWith("/approve")) Object.assign(it, healing());
  if (path.endsWith("/decline"))
    Object.assign(it, { ...decided("declined"), state: "stopped", step: "Declined", can: [], ended_at: now() });
  if (path.endsWith("/stop"))
    it.can = [
      {
        do: "break-off",
        title: "Break off k8s.secret:mail",
        send: { need: "k8s.secret:mail" },
        question: {
          title: "",
          lines: ["It should finish: it writes the database."],
          confirm: "Break it off",
          type: "k8s.secret:mail",
        },
      },
    ];
  return { body: { run: it } };
}

Given("the engine looked at the services auth, notifier and data", async (world: World) => {
  world.all = [
    one("Sustenaut/auth", [
      unit("Sustenaut/auth", "auth", [need("k8s.namespace:auth", "ready")]),
      unit("Sustenaut/auth", "team-access", []),
    ]),
    one("Sustenaut/data", [], ["data"]),
    one(NOTIFIER, [unit(NOTIFIER, "notifier", wanted())]),
  ];
  world.problem = "";
  world.runs = [];
  const token = "dana.access.token";
  const { at, asked, stop } = await service((what) => {
    const { status = 200, body } = answer(world, what) ?? { status: 404, body: {} };
    return { status, body: JSON.stringify(body) };
  }, token);
  Object.assign(world, { services: { convergence: at }, asked });
  world.stops.push(stop);
  world.headers = {
    "x-forwarded-email": ME,
    "x-forwarded-groups": "convergence",
    "x-forwarded-access-token": token,
  };
});
const notifier = (world: World) => world.all.find((s) => s.repository === NOTIFIER)!;

Given("every need is ready", (world: World) => {
  world.all = [one(NOTIFIER, [unit(NOTIFIER, "notifier", [need("k8s.namespace:notifier", "ready")])])];
});
Given("the engine has listed no service, saying {string}", (world: World, problem: string) => {
  Object.assign(world, { all: [], problem });
});
Given("the latest look at notifier failed: {string}", (world: World, failure: string) => {
  notifier(world).failure = failure;
});
Given("healing notifier is blocked: {string}", (world: World, why: string) => {
  notifier(world).walked[0].jobs[1].blocked = why;
});
Given("a heal of notifier is going", (world: World) => {
  world.runs = [{ ...waiting(), ...healing() }];
});
Given("a heal of notifier waits, and a check of it has ended", (world: World) => {
  world.runs = [
    waiting(),
    run("check:0", "Check notifier", { state: "done", step: "Every need is ready", ended_at: now() }),
  ];
});
Given("the engine approved a check of its own", (world: World) => {
  world.runs = [run("heal:0", "Check an upgrade: auth", { state: "done", ...decided("approved", "engine") })];
});
Given("a gate of docs waits for {string}: {string}", (world: World, group: string, text: string) => {
  world.runs = [run("gate:1", "Decision for docs", { state: "waiting", plan: { text, group, needs: [] } })];
});
When("the check has ended", (world: World) => {
  Object.assign(world.runs[0], {
    state: "done",
    step: "1 of 2 needs are not ready",
    ended_at: now(),
    can: [{ do: "heal", title: "Heal what it found", send: {} }],
  });
});
When("they follow the first earlier look", async (world: World) => {
  const list = await screen.findByRole("list", { name: "Earlier looks" });
  await world.user.click(within(list).getAllByRole("link")[0]);
});
When("they press the last {string}", async (world: World, name: string) =>
  world.user.click((await screen.findAllByRole("button", { name })).at(-1)!),
);

const rows = (label: string) => within(screen.getByRole("list", { name: label })).getAllByRole("listitem");
/** Each row's tag and the name it is about. */
const tagged = (label: string) =>
  rows(label).map(
    (r) => `${r.querySelector("code")!.previousElementSibling!.textContent} ${r.querySelector("code")!.textContent}`,
  );
Then("the services shown are {string}", (_: World, list: string) =>
  waitFor(() => expect(rows("Services").map((r) => within(r).getByRole("link").textContent)).toEqual(names(list))),
);
Then("the service {string} says {string}", async (_: World, name: string, said: string) => {
  const row = (await screen.findByRole("link", { name })).closest("li")!;
  expect(row.textContent).toContain(said);
});
Then("the needs that are not ready are {string}", (_: World, list: string) =>
  waitFor(() => expect(tagged("Needs that are not ready")).toEqual(names(list))),
);
Then("the plan makes {string}", (_: World, list: string) =>
  waitFor(() => expect(tagged("What it makes or mends")).toEqual(names(list))),
);
Then("the plan leaves {string}", (_: World, list: string) =>
  waitFor(() => expect(tagged("What it leaves as it is")).toEqual(names(list))),
);
Then("what was decided is {string}", (_: World, list: string) =>
  waitFor(() =>
    expect(
      rows("What was decided").map(
        (r) => `${within(r).getByRole("link").textContent}: ${r.children[0].children[0].textContent}`,
      ),
    ).toEqual(names(list)),
  ),
);
Then("the button {string} can't be pressed", async (_: World, name: string) => {
  expect(await screen.findByRole("button", { name })).toHaveProperty("disabled", true);
});
