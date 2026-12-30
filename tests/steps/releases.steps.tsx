// Releases inside the console, from the browser to the engine: a stand-in engine that does what the
// engine's own /console/releases and /console/jobs paths do.
import type { Job, Run } from "@console/jobs";
import { screen, waitFor, within } from "@testing-library/react";
import { Given, Then, When } from "quickpickle";
import { expect } from "vitest";
import type { Approval, Package, Packages } from "../../packages/area-releases/src/client";
import { names, service } from "./serving";

type World = {
  headers?: Record<string, string>;
  services: Record<string, string>;
  stops: (() => void)[];
  asked: string[];
  found: Packages;
  runs: Run[];
  jobs: Job[];
  approval: Approval | null;
  /** Where the press leads. */
  go?: string;
  /** What GitHub's code is refused with, and the status of that. */
  no?: [number, string];
  /** What the engine answers a look at the last approval with, while it can't. */
  blind?: number;
  /** What came of the code, when it is of an older press than the last approval. */
  older?: Approval;
};

const ME = "dana@example.org";
const PUBLISH = "repository.publish-wheel";
const at = (name: string) => `Sustenaut/${name}`;
const now = () => new Date().toISOString();

const pack = (name: string, more: Partial<Package> = {}): Package => ({
  name,
  repository: at(name),
  version: "1.0.0",
  waits: [],
  internal: [],
  by_hand: false,
  wave: null,
  after: [],
  published: [],
  jobs: [],
  ...more,
});
const waits = (...changes: string[]) =>
  changes.map((said) => {
    const [category, change] = said.split(": ");
    return { category, change };
  });

const run = (id: string, title: string, more: Partial<Run>): Run => ({
  id,
  about: [],
  kind: id.split(":")[0],
  area: "releases",
  action: "",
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
  journal: "https://github.com/Sustenaut/controlplane/actions/runs/7",
  can: [],
  plan: null,
  decided: null,
  ...more,
});

const job = (id: string, title: string, more: Partial<Job>): Job => ({
  id,
  title,
  help: "What it does.",
  words: [],
  area: "releases",
  care: "changes",
  cancel: "none",
  when: "",
  next: "",
  blocked: "",
  asks: [],
  question: { title: "", lines: [], note: "", confirm: "" },
  ...more,
});
const option = (value: string, label: string, of?: string) => ({
  value,
  label,
  max: {},
  ...(of ? { of: { repository: of } } : {}),
});
const jobs = [
  job("fleet-run.wave", "Run wave now", {
    question: { title: "Run wave now?", lines: ["It starts the workflow."], note: "", confirm: "Run it now" },
  }),
  job(PUBLISH, "Publish a Python release again", {
    asks: [
      {
        name: "repository",
        kind: "choice",
        label: "Of",
        help: "",
        options: [option(at("rest"), "rest"), option(at("tool"), "tool")],
      },
      {
        name: "version",
        kind: "choice",
        label: "Version",
        help: "",
        options: [
          option("3.0.0", "3.0.0", at("rest")),
          option("1.0.0", "1.0.0", at("tool")),
          option("0.9.0", "0.9.0", at("tool")),
        ],
      },
    ],
    question: { title: "Publish {version} of {repository} again?", lines: [], note: "", confirm: "Publish it" },
  }),
];

const RUN = "https://github.com/Sustenaut/controlplane/actions/runs/7";
const approval = (more: Partial<Approval>): Approval => ({
  round: "s0",
  wave: "w1",
  url: RUN,
  at: Date.parse("2026-12-27T05:00:00Z") / 1000,
  state: "approved",
  said: "",
  login: "",
  standing: false,
  record: [],
  ...more,
});
const APPROVED = { login: "dana-gh", state: "approved", comment: "Approved in the console" };

const WHAT_GOES = {
  title: "Release 3 packages, signed with your key?",
  lines: ["Your approval at GitHub covers all of them."],
  note: "",
  confirm: "Continue to GitHub",
  tiers: [
    [
      {
        name: "tool",
        size: "breaking",
        version: "1.0.0",
        changes: waits("removed: The old `hi`", "fixed: One bug less"),
      },
      { name: "base", size: "fix", version: "1.0.0", changes: waits("fixed: One bug less") },
    ],
    [{ name: "shop", size: "new", version: "", changes: waits("added: Carts") }],
  ],
};
const WAVE = run("wave:w9", "Release wave of 3 packages", {
  state: "waiting",
  step: "Waits for approval on GitHub",
  action: "wave.start",
  about: ["tool", "base", "shop"],
  steps: [
    { name: "tool", state: "waiting", said: "", tier: 1 },
    { name: "base", state: "waiting", said: "", tier: 1 },
    { name: "shop", state: "waiting", said: "needs tool", tier: 2 },
  ],
});

function answer(world: World, what: string): unknown {
  const [method, path] = what.split(/[ ?]/);
  if (path === "/console/releases/approval") {
    if (method === "GET" && world.blind) return undefined;
    if (method === "POST" && world.older) return { format: "wave-approval/1", last: world.older };
    if (method === "POST" && !world.no) world.approval = approval({ round: "s1", state: "approving" });
    const said = { format: "wave-approval/1", last: world.approval };
    return method === "POST" && world.no ? undefined : said;
  }
  if (path === "/console/jobs/wave.start/question") return { seen: "ab12", question: WHAT_GOES };
  if (path === "/console/jobs/wave.start/start") {
    world.runs.unshift(WAVE);
    return { run: WAVE, go: world.go };
  }
  if (path.endsWith("/approve")) return { run: world.runs[0], go: world.go };
  if (path === "/console/operations") return { format: "operations/1", operations: world.runs };
  if (path === "/console/releases") return world.found;
  if (path === "/console/jobs") return { jobs: world.jobs, problem: "" };
  if (path === "/console/jobs/runs") return { operations: world.runs, holds: [] };
  if (method === "POST" && path === "/console/jobs/fleet-run.wave/start")
    world.runs.unshift(run("fleet-run:wave-1", "Fleet run wave", { action: "fleet-run.wave", area: "jobs" }));
  const it = world.runs.find((r) => method === "POST" || path === `/console/jobs/runs/${r.id}`);
  return it && { run: it };
}

Given("base, tool and shop wait to be released, and rest does not", async (world: World) => {
  world.found = {
    problem: "",
    jobs: ["fleet-run.wave"],
    packages: [
      pack("base", { waits: waits("fixed: One bug less"), wave: 1 }),
      pack("rest"),
      pack("shop", { version: "", waits: waits("added: Carts"), wave: 2, after: ["base", "tool"] }),
      pack("tool", {
        waits: waits("added: Say hello with `hi`", "fixed: One bug less"),
        wave: 1,
        jobs: [{ id: PUBLISH, values: { repository: at("tool") } }],
      }),
    ],
  };
  world.runs = [];
  world.jobs = jobs;
  world.approval = null;
  world.no = undefined;
  world.blind = undefined;
  world.older = undefined;
  const token = "dana.access.token";
  const {
    at: engine,
    asked,
    stop,
  } = await service((what) => {
    const body = answer(world, what);
    const [status, refused] = world.no && what.startsWith("POST /console/releases/approval") ? world.no : [404, ""];
    return { status: body ? 200 : status, body: JSON.stringify(body ?? { refused }) };
  }, token);
  Object.assign(world, { services: { convergence: engine }, asked });
  world.stops.push(stop);
  world.headers = {
    "x-forwarded-email": ME,
    "x-forwarded-groups": "convergence",
    "x-forwarded-access-token": token,
  };
});
const of = (world: World, name: string) => world.found.packages.find((p) => p.name === name)!;

Given("everything is released", (world: World) => {
  world.found.packages = [pack("base"), pack("tool")];
});
Given("the engine could not read tool", (world: World) => {
  world.found.problem = "Sustenaut/tool could not be read (RuntimeError).";
  for (const p of world.found.packages) Object.assign(p, { wave: null, after: [] });
});
When("the engine has read tool", (world: World) => {
  world.found.problem = "";
});
Given("the next wave is full without tool", (world: World) => {
  Object.assign(of(world, "tool"), { wave: 2 });
});
When("the wave ends, and tool is released", (world: World) => {
  Object.assign(world.runs[0], { state: "done", step: "Done", ended_at: now() });
  Object.assign(of(world, "tool"), { version: "1.1.0", waits: [], wave: null });
});
Given("base and tool wait for each other", (world: World) => {
  Object.assign(of(world, "base"), { wave: null, after: ["tool"] });
  Object.assign(of(world, "tool"), { wave: null, after: ["base"] });
});
Given("tool and rest have internal changes too", (world: World) => {
  for (const name of ["tool", "rest"]) of(world, name).internal = waits("internal: Newer tools");
});
Given("core and cli are packages of one repository, and core has a change", (world: World) => {
  const one = { repository: at("several"), by_hand: true };
  const jobs = [{ id: PUBLISH, values: { repository: at("several") } }];
  world.found.packages = [pack("cli", { ...one, jobs }), pack("core", { ...one, waits: waits("added: Four") })];
  world.runs = [
    run("repository-job:p3", "Publish 1.0.0 of several again", {
      state: "done",
      step: "Done",
      ended_at: now(),
      action: PUBLISH,
      about: [at("several")],
    }),
  ];
});
Given("publishing tool is {string}", (world: World, state: "running" | "done" | "failed") => {
  const url = "https://github.com/Sustenaut/tool/actions/runs/5";
  of(world, "tool").published = [{ workflow: "wheel.yml", version: "1.0.0", state, url }];
});
Given("publishing tool has no run yet", (world: World) => {
  of(world, "tool").published = [{ workflow: "wheel.yml", version: "1.0.0", state: "running", url: "" }];
});
Given("a wave may be of tool alone", (world: World) => {
  of(world, "tool").jobs.unshift({ id: "fleet-run.wave", values: { package: "tool" } });
  world.jobs = jobs.map((it) =>
    it.id === "fleet-run.wave"
      ? {
          ...it,
          asks: [
            {
              name: "package",
              kind: "choice",
              label: "Release",
              help: "",
              options: [option("*", "every package that is due"), option("base", "base"), option("tool", "tool")],
            },
          ],
        }
      : it,
  );
});
Given(/^everything that is due goes in one wave(, with no approval here)?$/, (world: World, not?: string) => {
  world.found.jobs = ["wave.start"];
  world.go = not ? undefined : "https://github.com/login/oauth/authorize?client_id=a&state=s1";
  world.jobs = [
    ...jobs,
    job("wave.start", "Start the release wave", {
      asks_first: true,
      question: { title: "", lines: [], note: "", confirm: "See what goes" },
    }),
  ];
});
Given("the engine still reads the repositories", (world: World) => {
  const why = "11 of 38 repositories are not read yet.";
  world.found.problem = why;
  world.jobs.find((j) => j.id === "wave.start")!.blocked = why;
});
Given("tool may be released alone", (world: World) => {
  of(world, "tool").jobs.unshift({ id: "fleet-run.wave", values: { package: "tool" } });
});
Then("what goes is {string}", async (_: World, said: string) => {
  const region = await screen.findByRole("region", { name: "What goes" });
  const tiers = [...region.querySelectorAll(":scope > ol > li")].map((li) => {
    const packages = [...li.querySelectorAll(":scope > ul > li > span")];
    const line = (it: Element) => [...it.children].map((c) => c.textContent).join(" ");
    return `${li.querySelector("strong")?.textContent}: ${packages.map(line).join(", ")}`;
  });
  expect(tiers).toEqual(said.split("; "));
});
Then("of tool the changes are in sight: {string}", (_: World, said: string) => {
  const open = [...screen.getByRole("region", { name: "What goes" }).querySelectorAll("details[open] li")];
  expect(open.map((li) => li.textContent)).toEqual(names(said));
});
Given("the engine has read no package", (world: World) => {
  world.found.packages = [];
});
Given("the wave of tool waits for approval", (world: World) => {
  const ended = { state: "done" as const, step: "Done", ended_at: now(), action: PUBLISH, about: [at("tool")] };
  world.runs = [
    run("wave:w1", "Release wave of 1 package", {
      state: "waiting",
      step: "Waits for approval on GitHub",
      action: "wave.start",
      about: ["tool"],
    }),
    run("repository-job:p1", "Publish 1.0.0 of tool again", ended),
    run("repository-job:p2", "Publish 1.0.0 of base again", { ...ended, about: [at("base")] }),
  ];
});

const items = (list: string) => within(screen.getByRole("list", { name: list })).getAllByRole("listitem");
Then("the waves to come are {string}", (_: World, said: string) =>
  waitFor(() => expect(items("Waves to come").map((li) => li.textContent)).toEqual(said.split("; "))),
);
Then("the packages shown are {string}", (_: World, said: string) =>
  waitFor(() => expect(items("Packages").map((li) => within(li).getByRole("link").textContent)).toEqual(names(said))),
);
Then("the package {string} says {string}", async (_: World, name: string, said: string) => {
  const row = (await screen.findByRole("link", { name })).closest("li");
  await waitFor(() => expect(row?.textContent).toContain(said));
});
Then("the {string} are {string}", (_: World, list: string, said: string) =>
  waitFor(() =>
    expect(items(list).map((li) => [...li.children].map((c) => c.textContent).join(": "))).toEqual(names(said)),
  ),
);

Then("the wave asked for is of {string}", (world: World, name: string) =>
  waitFor(() =>
    expect(world.asked).toContain(
      `POST /console/jobs/fleet-run.wave/start ${JSON.stringify({ values: { package: name } })}`,
    ),
  ),
);

Given("the wave of tool can be approved here, at {string}", (world: World, go: string) => {
  world.go = go;
  world.runs = [
    run("wave:w1", "Release wave of 1 package", {
      state: "waiting",
      step: "Waits for approval on GitHub",
      action: "wave.start",
      about: ["tool"],
      journal: RUN,
      can: [
        {
          do: "approve",
          title: "Approve this wave",
          send: { sha256: "ab12" },
          question: {
            title: "Release tool 1.1.0, signed with your key?",
            confirm: "Continue to GitHub",
            type: "",
            lines: ["GitHub asks you to authorise Sustenaut console approvals, and brings you back here."],
          },
        },
      ],
    }),
  ];
});
When("GitHub has the approval on record", (world: World) => {
  world.approval = approval({ round: "s1", login: "dana-gh", record: [APPROVED] });
});
Given("their last approval was {string}, saying {string}", (world: World, state: Approval["state"], said: string) => {
  world.approval = approval({ state, said });
});
Given("their last approval was taken, but may still stand at GitHub", (world: World) => {
  world.approval = approval({ login: "dana-gh", record: [APPROVED], standing: true });
});
Given("the engine answers GitHub's code with {int} {string}", (world: World, status: number, said: string) => {
  world.no = [status, said];
});
Given("the engine is at work on their approval", (world: World) => {
  world.approval = approval({ round: "s1", state: "approving" });
});
Given("the last approval can't be read", (world: World) => {
  world.blind = 503;
});
When("the last approval can be read again", (world: World) => {
  world.blind = undefined;
});
Given("a newer approval of theirs was taken", (world: World) => {
  world.approval = approval({ round: "s2", login: "dana-gh", record: [APPROVED] });
  world.older = approval({ round: "s1", state: "refused", said: "A newer press took its place." });
});
Given("what they authorise for this approval may still stand", (world: World) => {
  world.older = approval({ round: "s1", login: "dana-gh", record: [APPROVED], standing: true });
});
Then("the engine was given GitHub's code once", async (world: World) => {
  const call = `POST /console/releases/approval ${JSON.stringify({ code: "c1", state: "s1" })}`;
  await waitFor(() => expect(world.asked.filter((a) => a.startsWith("POST"))).toEqual([call]));
});
Then("the engine was given no code", (world: World) => {
  expect(world.asked.filter((a) => a.startsWith("POST"))).toEqual([]);
});
Then("the page shows an earlier approval, of {string}", async (_: World, wave: string) => {
  await screen.findByRole("heading", { name: "An earlier approval of yours" });
  expect(screen.getByText(new RegExp(`^Wave ${wave}, .*\\b27\\b`))).toBeTruthy();
});
Given(
  /^a wave of base and tool is "([^"]*)"(, and left tool out)?$/,
  (world: World, state: Run["state"], out?: string) => {
    world.runs = [
      run("wave:w1", "Release wave of 2 packages", {
        state,
        about: ["base", "tool"],
        steps: [
          { name: "base 1.1.0", state: "running" },
          { name: "tool 1.1.0", state: out ? "stopped" : "waiting" },
        ],
      }),
    ];
  },
);
Given("a wave of tool alone is running", (world: World) => {
  world.runs = [
    run("wave:w1", "Release wave of 1 package", {
      about: ["tool"],
      steps: [{ name: "tool 1.1.0", state: "running" }],
    }),
  ];
});
Given("shop comes after tool alone", (world: World) => {
  of(world, "shop").after = ["tool"];
});
Given("tool is out at the version of the wave, with a newer change", (world: World) => {
  of(world, "tool").version = "1.1.0";
});
