// Jobs inside the console, from the browser to the engine: the console drawn in jsdom, its real
// server, and a stand-in engine that does what the engine's own /console/jobs paths do.
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";
import { Given, Then, When } from "quickpickle";
import { expect } from "vitest";
import type { Ask, Job, Jobs, Run, Runs } from "@console/jobs";
import { names, service } from "./serving";

type World = {
  user: ReturnType<typeof userEvent.setup>;
  headers?: Record<string, string>;
  services: Record<string, string>;
  stops: (() => void)[];
  asked: string[];
  pace?: number;
  /** While it is there, what is read waits for it. */
  wait?: Promise<void>;
  go?: () => void;
  /** What is read is answered with an error. */
  stumbles?: boolean;
  jobs: Jobs;
  runs: Runs;
  /** What the next button is refused with. */
  no?: string;
};

const ROOT = "/console/jobs";
const ME = "dana@example.org";
const minutes = (n: number) => new Date(Date.now() + n * 60_000).toISOString();

const run = (id: string, title: string, more: Partial<Run> = {}): Run => ({
  id,
  about: ["Sustenaut/auth"],
  kind: id.split(":")[0],
  area: "jobs",
  action: "window.open",
  title,
  state: "running",
  step: "",
  steps: [],
  by: ME,
  reason: "",
  since: minutes(0),
  expected_end: null,
  ended_at: null,
  why: "",
  note: "",
  journal: "/freezes",
  can: [],
  ...more,
});
const opening = (reason = "fix a client", more: Partial<Run> = {}) =>
  run("window:f1", "Admin window of auth", {
    step: "Open: Container started (its pod is Pending)",
    steps: [
      { name: "Open: Container started", state: "running", at: minutes(0), said: "its pod is Pending" },
      { name: "Open: Verdict read", state: "waiting" },
    ],
    reason,
    expected_end: minutes(10),
    can: [{ do: "cancel", title: "Cancel" }],
    ...more,
  });
const nightly = (n: number, more: Partial<Run> = {}) =>
  run(`fleet-run:nightly-${n}`, "Fleet run nightly", { action: "fleet-run.nightly", journal: "/fleet-runs", ...more });
const failed = () =>
  nightly(1, {
    state: "failed",
    step: "Failed",
    why: "GitHub says: failure",
    by: "the schedule",
    since: "2026-12-24T02:41:00Z",
    ended_at: "2026-12-24T03:41:00Z",
    can: [{ do: "again", title: "Run nightly again" }],
  });

const auth = { value: "Sustenaut/auth", label: "auth", max: { minutes: 30 } };
const terms = (): Ask[] => [
  { name: "repository", kind: "choice", label: "Of", help: "", options: [auth] },
  { name: "minutes", kind: "number", label: "Minutes", help: "How long.", min: 1, max: 30, start: 15 },
  { name: "reason", kind: "text", label: "Why", help: "One line.", max: 200 },
];
const job = (id: string, title: string, more: Partial<Job>): Job => ({
  id,
  title,
  help: `${title}, in a sentence.`,
  words: [],
  area: "jobs",
  care: "danger",
  cancel: "undoes",
  when: "",
  next: "",
  blocked: "",
  asks: terms(),
  question: { title: "", lines: [], note: "", confirm: "" },
  ...more,
});

/** The engine's answer; undefined for what it does not know. */
function answer(world: World, what: string, body: string): { status?: number; body: unknown } | undefined {
  const [method, path] = what.split(" ");
  const { operations } = world.runs;
  if (path === "/console/operations") return { body: { format: "operations/1", operations: [] } };
  if (method === "GET") {
    if (world.stumbles) return { status: 500, body: "no" };
    if (path === ROOT) return { body: world.jobs };
    if (path === `${ROOT}/runs`) return { body: world.runs };
    const one = operations.find((r) => [r.id, r.begun_by?.id].some((id) => path === `${ROOT}/runs/${id}`));
    return one ? { body: { run: one } } : { status: 404, body: { refused: "There is no such run" } };
  }
  if (world.no) return { status: 409, body: { refused: world.no } };
  const begun = (it: Run) => {
    operations.unshift(it);
    return { body: { run: it } };
  };
  const started = nightly(2, { state: "asked", step: "GitHub was asked to start it", reason: "Run now" });
  if (path === `${ROOT}/window.open/start`)
    return begun(opening((JSON.parse(body) as { values: { reason: string } }).values.reason));
  if (path === `${ROOT}/fleet-run.nightly/start` || path.endsWith("/again")) return begun(started);
  const [it] = operations;
  if (path.endsWith("/cancel")) Object.assign(it, { can: [], step: `Cancelling: ${it.step}` });
  else Object.assign(it, { can: [], state: "done", step: "Ended", note: "", ended_at: minutes(0) });
  return { body: { run: it } };
}

Given("the engine can open an admin window of auth, freeze it, or run the nightly", async (world: World) => {
  world.jobs = {
    problem: "",
    jobs: [
      job("window.open", "Open an admin window", {
        words: ["tunnel"],
        question: {
          title: "Open an admin window of {repository}?",
          lines: [
            "Its admin tunnel opens for {minutes} min, then the engine closes it.",
            "The journal says why: {reason}",
          ],
          note: "",
          confirm: "Open the window",
        },
      }),
      job("freeze.start", "Freeze account changes", {
        question: {
          title: "Freeze {repository}?",
          lines: ["Access changes wait until it ends.", "It says {nothing}."],
          note: "Start no deploy of it from a laptop meanwhile.",
          confirm: "Freeze",
        },
      }),
      job("fleet-run.nightly", "Run nightly now", {
        care: "changes",
        cancel: "none",
        when: "Every day at 02:41 UTC",
        next: "2026-12-27T02:41:00Z",
        asks: [],
        question: {
          title: "Run nightly now?",
          lines: ["Its next time stays as it is."],
          note: "",
          confirm: "Run it now",
        },
      }),
    ],
  };
  world.runs = { operations: [failed()], holds: [] };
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
Given("the engine can freeze notes too, for up to 5 minutes", (world: World) => {
  const [of] = world.jobs.jobs[1].asks;
  if (of.kind === "choice") of.options.push({ value: "Sustenaut/notes", label: "notes", max: { minutes: 5 } });
});
Given("the engine has no jobs", (world: World) => {
  world.jobs.jobs = [];
});
Given("the engine has no runs", (world: World) => {
  world.runs.operations = [];
});
Given("the engine says of the jobs {string}", (world: World, said: string) => {
  world.jobs.problem = said;
});
Given("the job {string} is blocked: {string}", (world: World, id: string, why: string) => {
  world.jobs.jobs.find((j) => j.id === id)!.blocked = why;
});
Given("the nightly is going", (world: World) => {
  world.jobs.jobs.find((j) => j.id === "fleet-run.nightly")!.blocked = "A run of nightly is going: wait for it to end.";
  world.runs.operations.unshift(
    nightly(2, {
      step: "Running on GitHub",
      journal: "https://github.com/Sustenaut/release-controlplane/actions/runs/7",
    }),
  );
});
Given("the console looks every {int} ms", (world: World, pace: number) => {
  world.pace = pace;
});
When("the nightly has ended, which the engine has yet to see on GitHub", async (world: World) => {
  const looks = () => world.asked.filter((call) => call === `GET ${ROOT}`).length;
  const before = looks();
  Object.assign(world.runs.operations[0], { state: "done", step: "Done", ended_at: minutes(0) });
  await waitFor(() => expect(looks()).toBeGreaterThan(before)); // it is still blocked in this one
});
When("the nightly has ended", (world: World) => {
  world.jobs.jobs.find((j) => j.id === "fleet-run.nightly")!.blocked = "";
  Object.assign(world.runs.operations[0], { state: "done", step: "Done", ended_at: minutes(0) });
});
Then("the button {string} can be pressed", (_: World, name: string) =>
  waitFor(() => expect(screen.getByRole("button", { name }).getAttribute("aria-disabled")).not.toBe("true")),
);

const choice = (name: string, label: string, options: [string, string, string?][]): Ask => ({
  name,
  label,
  kind: "choice",
  help: "",
  options: options.map(([value, said, of]) => ({
    value,
    label: said,
    max: {},
    ...(of && { of: { repository: of } }),
  })),
});
const [tool, other, shop] = ["Sustenaut/tool", "Sustenaut/other", "Sustenaut/shop shop"];
const commit = (said: string) => choice("commit", "Commit", [[said.slice(0, 7), said, shop]]);
Given(
  "the engine can publish a release of tool or other again, and deploy shop at {string}",
  (world: World, said: string) => {
    const more = { care: "changes", cancel: "none" } as const;
    world.jobs.jobs.push(
      job("repository.publish-wheel", "Publish a Python release again", {
        ...more,
        asks: [
          choice("repository", "Of", [
            [other, "other"],
            [tool, "tool"],
          ]),
          choice("version", "Version", [
            ["3.0.0", "3.0.0", other],
            ["1.1.0", "1.1.0", tool],
            ["1.0.0", "1.0.0", tool],
          ]),
        ],
        question: { title: "Publish {version} of {repository} again?", lines: [], note: "", confirm: "Publish it" },
      }),
      job("repository.deploy-again", "Deploy a service again", {
        ...more,
        asks: [choice("repository", "Of", [[shop, "shop"]]), commit(said)],
        question: { title: "Deploy {repository} at {commit}?", lines: [], note: "", confirm: "Deploy it" },
      }),
    );
  },
);
When("main of shop is at {string}", (world: World, said: string) => {
  world.jobs.jobs.find((j) => j.id === "repository.deploy-again")!.asks[1] = commit(said);
});
Then("the field {string} waits for the one above", async (_: World, label: string) => {
  const list = await screen.findByLabelText<HTMLSelectElement>(label);
  expect([list.disabled, list.selectedOptions[0].text]).toEqual([true, "Choose what is above first"]);
});
Then("{string} offers {string}", (_: World, label: string, said: string) =>
  waitFor(() => {
    const options = [...screen.getByLabelText<HTMLSelectElement>(label).options].filter((o) => o.value);
    expect(options.map((o) => o.text)).toEqual(names(said));
  }),
);

Given("the engine could not close the window: {string}", (world: World, why: string) => {
  const can = [{ do: "close", title: "Close again" }];
  world.runs.operations.unshift(opening("", { state: "failed", step: "Not closed", why, can }));
});
Given("the engine has a freeze standing until {word}", (world: World, until: string) => {
  world.runs.operations.unshift(run("freeze:f1", "Freeze of auth", { step: `Frozen until ${until}` }));
});
Given("the engine skipped the nightly: {string}", (world: World, why: string) => {
  world.runs.operations = [nightly(1, { state: "stopped", step: "Skipped", why, ended_at: minutes(0) })];
});
Given("the engine ended a window, and released a wave", (world: World) => {
  const ended: Partial<Run> = { state: "done", ended_at: minutes(0), can: [] };
  world.runs.operations.unshift(
    opening("", { ...ended, step: "Ended" }),
    run("wave:w1", "Release wave of 2 packages", { ...ended, action: "wave.start", step: "Ended: 2 of 2 released" }),
  );
});
Given("the engine has a wave that waits for approval", (world: World) => {
  world.runs.operations.unshift(
    run("wave:w1", "Release wave of 2 packages", {
      state: "waiting",
      journal: "https://github.com/o/r/actions/runs/9",
    }),
  );
});

Given("a wave begun from here waits for approval", (world: World) => {
  const begun_by = { id: "fleet-run:wave-1", action: "fleet-run.wave" };
  world.jobs.jobs.push(
    job("fleet-run.wave", "Run wave now", { blocked: "A run of wave is going: wait for it to end." }),
  );
  world.runs.operations.unshift(
    run("wave:w1", "Release wave of 2 packages", { action: "wave.start", state: "waiting", begun_by }),
  );
});
When("the engine forgets its runs", (world: World) => {
  world.runs.operations.length = 0;
});
Then("the whole name {string} shows over the last breadcrumb", (_: World, name: string) => {
  expect(within(screen.getByRole("navigation", { name: "Breadcrumb" })).getByTitle(name).textContent).toBe(name);
});

Given("a wave and its release are under way", (world: World) => {
  const since = minutes(-5);
  world.runs.holds = [
    { kind: "wave", id: "w1", state: "approved", since },
    { kind: "release", id: "r1", state: "merging", since },
  ];
});
When("the wave has ended", (world: World) => {
  world.runs.holds = [];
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
  world.runs.operations.unshift(opening());
});
When("the engine has undone it", (world: World) => {
  Object.assign(world.runs.operations[0], { state: "stopped", step: "Cancelled", ended_at: minutes(0) });
});
When("the engine could not undo it: {string}", (world: World, why: string) => {
  Object.assign(world.runs.operations[0], { state: "failed", step: "Not closed", why });
});
Then("the dialog says {string}, with a spinner", async (_: World, said: string) => {
  const dialog = await screen.findByRole("dialog");
  expect(await within(dialog).findByRole("progressbar", { name: said })).toBeTruthy();
});
Then("the dialog is gone", () => waitFor(() => expect(screen.queryByRole("dialog")).toBeNull()));

When("the engine has opened the window", (world: World) => {
  Object.assign(world.runs.operations[0], {
    step: "Open until later",
    steps: [{ name: "Open: Verdict read", state: "done", at: minutes(0) }],
    note: "The admin tunnel is open. The engine closes it at its end.",
    can: [{ do: "close", title: "Close the admin window" }],
  });
});
When("the engine refuses with {string}", (world: World, no: string) => {
  world.no = no;
});
When("GitHub has ended the run", (world: World) => {
  const journal = "https://github.com/o/r/actions/runs/8";
  Object.assign(world.runs.operations[0], { state: "done", step: "Done", journal, ended_at: minutes(0) });
});
When("they confirm with {string}", async (world: World, name: string) =>
  world.user.click(within(await screen.findByRole("dialog")).getByRole("button", { name })),
);
When("they give a reason of {int} characters", async (_: World, n: number) => {
  fireEvent.change(await screen.findByLabelText("Why"), { target: { value: "x".repeat(n) } });
});

Then("the jobs shown are {string}", (_: World, list: string) =>
  waitFor(() =>
    expect(screen.getAllByRole("article").map((a) => within(a).getByRole("heading").textContent)).toEqual(names(list)),
  ),
);
Then("the runs that ended are {string}", (_: World, list: string) =>
  waitFor(() => {
    const rows = within(screen.getByRole("list", { name: "Runs that ended" })).getAllByRole("listitem");
    const said = rows.map(
      (r) => `${within(r).getByRole("link").textContent}: ${r.children[0].children[0].textContent}`,
    );
    expect(said).toEqual(names(list));
  }),
);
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
Then("nothing is said to hold a deploy", () =>
  waitFor(() => expect(screen.queryByRole("list", { name: "Deploys are held by" })).toBeNull()),
);
Then("the engine was asked to change nothing", (world: World) => {
  expect(world.asked.filter((call) => call.startsWith("POST"))).toEqual([]);
});
Then("the field {string} still holds {string}", (_: World, label: string, value: string) => {
  expect(screen.getByLabelText(label)).toHaveProperty("value", value);
});
Then("the button {string} waits, saying {string}", async (_: World, name: string, why: string) => {
  const button = await screen.findByRole("button", { name });
  await waitFor(() => expect(button.getAttribute("aria-disabled")).toBe("true"));
  expect(document.getElementById(button.getAttribute("aria-describedby")!)!.textContent).toBe(why);
});
