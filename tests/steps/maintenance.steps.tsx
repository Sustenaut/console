// Maintenance inside the console, from the browser to the engine: the console drawn in jsdom, its
// real server, and a stand-in engine that does what the engine's own /console/maintenance paths do.
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";
import { Given, Then, When } from "quickpickle";
import { expect } from "vitest";
import type { FleetRun, FleetRuns, Freezes, Piece, Start, Terms } from "../../packages/area-maintenance/src/types";
import { names, service } from "./serving";

type World = {
  user: ReturnType<typeof userEvent.setup>;
  headers?: Record<string, string>;
  services: Record<string, string>;
  stops: (() => void)[];
  asked: string[];
  /** While it is there, what is read waits for it. */
  wait?: Promise<void>;
  go?: () => void;
  /** What is read is answered with an error. */
  stumbles?: boolean;
  freezes?: Freezes;
  fleet: FleetRuns;
  /** What the next button is refused with. */
  no?: string;
};

const ROOT = "/console/maintenance";
const ME = "dana@example.org";
const minutes = (n: number) => new Date(Date.now() + n * 60_000).toISOString();

const piece = (kind: Piece["kind"], more: Partial<Piece> = {}): Piece => ({
  id: `${kind}:f1`,
  kind,
  ref: "f1",
  title: `${kind === "window" ? "Admin window" : "Freeze"} of auth`,
  repository: "Sustenaut/auth",
  what: "auth",
  state: "running",
  step: kind === "window" ? "Open: Container started (its pod is Pending)" : "Frozen until later",
  steps: [{ name: "Open: Container started", state: "running", at: minutes(0), said: "its pod is Pending" }],
  by: ME,
  reason: "",
  since: minutes(0),
  expected_end: minutes(10),
  ended_at: null,
  why: "",
  end: kind === "window" ? "" : "unfreeze",
  cancel: false,
  past: false,
  ...more,
});
const start = (state: string, more: Partial<Start> = {}): Start => ({
  key: `nightly@${state}`,
  kind: "time",
  slot: "",
  by: "schedule",
  at: "2026-12-24T02:41:00Z",
  state,
  url: "https://github.com/o/r/actions/runs/7",
  ...more,
});
const fleetRun = (name: string, more: Partial<FleetRun> = {}): FleetRun => ({
  name,
  description: "",
  workflow: `o/r/.github/workflows/fleet-${name}.yml`,
  inputs: {},
  at: [],
  days: [],
  changed: [],
  late_after_minutes: 60,
  next: "",
  rows: [],
  ...more,
});

/** The engine's answer; undefined for what it does not know. */
function answer(world: World, what: string, body: string): { status?: number; body: unknown } | undefined {
  const [method, path] = what.split(" ");
  const f = world.freezes;
  if (path === "/console/operations") return { body: { format: "operations/1", operations: [] } };
  if (path.startsWith(`${ROOT}/f`) && !path.includes("fleet") && !f)
    return { status: 503, body: { refused: "This engine freezes nothing" } };
  if (method === "GET" && world.stumbles) return { status: 500, body: "no" };
  if (method === "POST" && world.no) return { status: 409, body: { refused: world.no } };
  if (method === "POST" && f && /\/(freezes|windows)$/.test(path)) {
    const { reason, minutes: n } = JSON.parse(body) as Terms;
    f.current = piece(path.endsWith("windows") ? "window" : "freeze", {
      reason,
      expected_end: minutes(n),
      cancel: true,
      end: "",
      step: "Container started (its pod is Pending)",
    });
  } else if (method === "POST" && f && path.endsWith("/f1/cancel")) {
    Object.assign(f.current!, { cancel: false, step: `Cancelling: ${f.current!.step}` });
  } else if (method === "POST" && f && /\/f1\/(close|unfreeze)$/.test(path)) {
    f.ended = [{ ...f.current!, state: "done", step: "Ended", end: "", ended_at: minutes(0) }, ...f.ended];
    f.current = null;
  } else if (path === `${ROOT}/fleet-runs/nightly/run`) {
    world.fleet.runs[0].rows.unshift(start("dispatched", { kind: "person", by: ME, url: "" }));
  }
  if (path.startsWith(`${ROOT}/fleet-runs`)) return { body: world.fleet };
  if (path.startsWith(ROOT)) return { body: world.freezes };
}

Given("the engine may freeze auth, or open its admin window, for up to 30 minutes", async (world: World) => {
  const auth = { repository: "Sustenaut/auth", what: "auth", unit: "auth", workflow: "auth.yml" };
  world.freezes = {
    declared: [{ ...auth, max_minutes: 30, window: true }],
    current: null,
    ended: [],
    problem: "",
    holds: [],
  };
  world.fleet = {
    problem: "",
    runs: [
      fleetRun("nightly", {
        description: "Bumps every repository.",
        at: ["02:41"],
        next: "2026-12-26T02:41:00Z",
        rows: [start("failure"), start("waiting", { kind: "person" }), start("skipped", { kind: "skip", url: "" })],
      }),
      fleetRun("security", { at: ["06:00"], days: ["tue"], changed: ["floors.json"], next: "2026-12-29T06:00:00Z" }),
      fleetRun("wave"),
    ],
  };
  const token = "dana.access.token";
  const { at, asked, stop } = await service(
    (what, said) => {
      const { status = 200, body } = answer(world, what, said) ?? { status: 404, body: {} };
      return { status, body: JSON.stringify(body) };
    },
    token,
    (what) => (what.startsWith("GET") ? world.wait : undefined),
  );
  Object.assign(world, { services: { convergence: at }, asked });
  world.stops.push(stop);
  world.headers = {
    "x-forwarded-email": ME,
    "x-forwarded-groups": "convergence",
    "x-forwarded-access-token": token,
  };
});
Given("the engine may freeze notes too, for up to 5 minutes and without an admin window", (world: World) => {
  const notes = { repository: "Sustenaut/notes", what: "notes", unit: "notes", workflow: "notes.yml" };
  world.freezes!.declared.push({ ...notes, max_minutes: 5, window: false });
});
Given("the engine may freeze nothing", (world: World) => {
  world.freezes!.declared = [];
});
Given("an engine without freezes", (world: World) => {
  world.freezes = undefined;
});
Given("the engine declares no fleet runs", (world: World) => {
  world.fleet.runs = [];
});
Given("no run of nightly is going", (world: World) => {
  world.fleet.runs[0].rows = [start("failure")];
});
Given(/^the engine says of the (freezes|fleet runs) "(.*)"$/, (world: World, of: string, said: string) => {
  (of === "freezes" ? world.freezes! : world.fleet).problem = said;
});
Given("the engine could not close the window: {string}", (world: World, why: string) => {
  world.freezes!.current = piece("window", { state: "failed", step: "Not closed", why, end: "close" });
});
Given("the engine could not unfreeze auth: {string}", (world: World, why: string) => {
  world.freezes!.current = piece("freeze", { state: "failed", step: "Not unfrozen", why });
});
Given("auth is frozen past its end", (world: World) => {
  world.freezes!.current = piece("freeze", { past: true, expected_end: minutes(-3) });
});

Given("a wave and its release are under way", (world: World) => {
  const since = minutes(-5);
  world.freezes!.holds = [
    { kind: "wave", id: "w1", state: "approved", since },
    { kind: "release", id: "r1", state: "merging", since },
  ];
});
When("the wave has ended", (world: World) => {
  world.freezes!.holds = [];
});

Given("the engine stumbles", (world: World) => {
  world.stumbles = true;
});
When("the engine is back", (world: World) => {
  world.stumbles = false;
});
Given("the next look fails, and is slow to", async (world: World) => {
  world.stumbles = true;
  world.wait = new Promise((go) => (world.go = go));
  world.stops.unshift(world.go!);
  const before = world.asked.length;
  await waitFor(() => expect(world.asked.length).toBeGreaterThan(before));
});
When("the slow look has failed", async (world: World) => {
  world.go!();
  await new Promise((r) => setTimeout(r, 50)); // its answer has been drawn by now
});

Given("the engine is opening a window", (world: World) => {
  world.freezes!.current = piece("window", { cancel: true });
});
When("the engine has frozen auth", (world: World) => {
  Object.assign(world.freezes!.current!, { step: "Frozen until later", end: "unfreeze", cancel: false });
});
When("the engine has undone it", (world: World) => {
  const f = world.freezes!;
  f.ended = [{ ...f.current!, state: "stopped", step: "Cancelled", ended_at: minutes(0) }, ...f.ended];
  f.current = null;
});
When("the engine could not undo it: {string}", (world: World, why: string) => {
  Object.assign(world.freezes!.current!, { state: "failed", step: "Not closed", why, end: "close" });
});
Then("the dialog says {string}, with a spinner", async (_: World, said: string) => {
  const dialog = await screen.findByRole("dialog");
  expect(await within(dialog).findByRole("progressbar", { name: said })).toBeTruthy();
});
Then("the dialog is gone", () => waitFor(() => expect(screen.queryByRole("dialog")).toBeNull()));

When("the engine has opened the window", (world: World) => {
  const steps: Piece["steps"] = [{ name: "Open: Verdict read", state: "done", at: minutes(0) }];
  world.freezes!.current = { ...world.freezes!.current!, step: "Open until later", steps, end: "close", cancel: false };
});
When("the engine refuses with {string}", (world: World, no: string) => {
  world.no = no;
});
When("GitHub has ended the run", (world: World) => {
  const [row] = world.fleet.runs[0].rows;
  Object.assign(row, { state: "success", url: "https://github.com/o/r/actions/runs/8" });
});
When("they confirm with {string}", async (world: World, name: string) =>
  world.user.click(within(await screen.findByRole("dialog")).getByRole("button", { name })),
);
When("they give a reason of {int} characters", async (_: World, n: number) => {
  fireEvent.change(await screen.findByLabelText("Why"), { target: { value: "x".repeat(n) } });
});

Then("the step {string} is {string}", (_: World, name: string, state: string) =>
  waitFor(() => expect(screen.getByText(name).closest("li")!.dataset.state).toBe(state)),
);
Then("the step {string} is {string}, saying {string}", async (_: World, name: string, state: string, said: string) => {
  const step = (await screen.findByText(name)).closest("li")!;
  expect([step.dataset.state, step.textContent]).toEqual([state, expect.stringContaining(said)]);
});
Then("deploys are held by {string}", async (_: World, list: string) => {
  const rows = within(await screen.findByRole("list", { name: "Deploys are held by" })).getAllByRole("listitem");
  const held = rows.map((row) => `${row.children[1].textContent} ${row.children[0].textContent}`);
  expect(held).toEqual(names(list));
});
Then("the engine was asked to change nothing", (world: World) => {
  expect(world.asked.filter((call) => call.startsWith("POST"))).toEqual([]);
});
Then("the field {string} still holds {string}", (_: World, label: string, value: string) => {
  expect(screen.getByLabelText(label)).toHaveProperty("value", value);
});
Then("the run {string} went {string}", (_: World, name: string, list: string) =>
  waitFor(() => {
    const rows = within(screen.getByRole("table", { name: `The latest runs of ${name}` })).getAllByRole("row");
    const went = rows.slice(1).map((row) => within(row).getAllByRole("cell").at(-1)!.textContent!);
    expect(went.map((said) => said.replace(/, opens in a new tab.*|\(opens.*/, "").trim())).toEqual(names(list));
  }),
);
Then("the button {string} waits, saying {string}", async (_: World, name: string, why: string) => {
  const button = await screen.findByRole("button", { name });
  expect(button.getAttribute("aria-disabled")).toBe("true");
  expect(document.getElementById(button.getAttribute("aria-describedby")!)!.textContent).toBe(why);
});
