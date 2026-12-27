// Repositories inside the console, from the browser to the engine: a stand-in engine that answers
// as its own /console/repositories does.
import type { Job, Run } from "@console/jobs";
import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { Given, Then, When, type DataTable } from "quickpickle";
import { expect } from "vitest";
import {
  SETTINGS,
  type Changes,
  type Grade,
  type Letter,
  type Nightly,
  type Repositories,
  type Repository,
  type Settings,
} from "../../packages/area-repositories/src/client";
import { names, service } from "./serving";

type World = {
  headers?: Record<string, string>;
  services: Record<string, string>;
  stops: (() => void)[];
  repositories: Repositories;
  history: Changes;
  runs: Run[];
  jobs: Job[];
  no: Record<string, string>;
  asked: string[];
  user: UserEvent;
};

const DEPLOY = "repository.deploy";
const at = (name: string) => `Sustenaut/${name}`;

const settings = (project: string, on = "", variables: string[] = []): Settings => ({
  project,
  variables,
  ...(Object.fromEntries(
    ["board", "protect", "govern", "queue", "deploy"].map((key) => [key, on.split(" ").includes(key)]),
  ) as Omit<Settings, "project" | "variables">),
});
const repository = (name: string, its: Settings, more: Partial<Repository> = {}): Repository => ({
  repository: at(name),
  settings: its,
  merged_by: "person",
  read: true,
  private: false,
  version: "",
  commit: "abcdef1234",
  subject: "Move to the newest Keycloak",
  pushed: "2026-12-26T21:00:00Z",
  jobs: [],
  grades: null,
  nightly: { state: "", url: "", pulls: [] },
  ...more,
});
const grade = (letter: Letter, ...took: Grade["took"]): Grade => ({ letter, start: "Start at A", took });
const nightly = (name: string, state: Nightly["state"], pull: number): Nightly => ({
  state,
  url: `https://github.com/job/${name}`,
  pulls: [{ number: pull, title: "Update tools", url: `https://github.com/pull/${pull}` }],
});

const job: Job = {
  id: DEPLOY,
  title: "Deploy a unit",
  help: "Deploys what main is at.",
  words: [],
  area: "services",
  care: "changes",
  cancel: "none",
  when: "",
  next: "",
  blocked: "",
  asks: [
    {
      name: "repository",
      kind: "choice",
      label: "Of",
      help: "",
      options: ["auth", "notes"].map((name) => ({ value: at(name), label: name, max: {} })),
    },
  ],
  question: { title: "Deploy {repository} to live?", lines: [], note: "", confirm: "Deploy it" },
};
const run = (id: string, title: string, more: Partial<Run>): Run => ({
  id,
  about: [at("auth")],
  kind: "repository-job",
  area: "services",
  action: DEPLOY,
  title,
  state: "running",
  step: "",
  steps: [],
  by: "dana@example.org",
  reason: "",
  since: "2026-12-27T08:00:00Z",
  expected_end: null,
  ended_at: null,
  why: "",
  note: "",
  journal: "",
  can: [],
  plan: null,
  decided: null,
  ...more,
});

const onOff = ["On", "Off"].map((label) => ({ value: label.toLowerCase(), label, max: {} }));
const has = (auth: string, notes: string) => ({
  by: "repository",
  values: { [at("auth")]: auth, [at("notes")]: notes },
});
const settingsJob: Job = {
  ...job,
  id: SETTINGS,
  title: "Change a repository's settings",
  area: "repositories",
  asks_first: true,
  asks: [
    job.asks[0],
    {
      name: "project",
      kind: "choice",
      label: "Project",
      help: "",
      options: [
        ["-", "None"],
        ["pub", "pub"],
        ["sustenaut", "sustenaut"],
        ["+", "A new one, named below"],
      ].map(([value, label]) => ({ value, label, max: {} })),
      now: has("sustenaut", "sustenaut"),
    },
    { name: "name", kind: "text", label: "New project", help: "", max: 40, optional: true },
    { name: "protect", kind: "choice", label: "Main is protected", help: "", options: onOff, now: has("on", "off") },
    {
      name: "queue",
      kind: "choice",
      label: "Update merged by the nightly",
      help: "",
      options: onOff,
      now: has("off", "off"),
    },
    { name: "reason", kind: "text", label: "Why", help: "", max: 200 },
  ],
  question: { title: "", lines: [], note: "", confirm: "Show the change" },
};
const changing = () =>
  run("settings:c1", "Settings of auth", {
    kind: "settings",
    area: "repositories",
    action: SETTINGS,
    step: "Its pull request is open: it merges once its checks pass",
    journal: "https://github.com/Sustenaut/release-state/pull/9",
    can: [{ do: "withdraw", title: "Cancel this change" }],
  });

const changed = (n: number, before: Settings | null, after: Settings | null) => ({
  sha: `s${n}`,
  url: `https://github.com/Sustenaut/release-state/commit/s${n}`,
  at: "2026-12-20T10:00:00Z",
  title: `Change ${n}`,
  before,
  after,
});

function answer(world: World, what: string): unknown {
  const path = what.split(/[ ?]/)[1];
  if (path === "/console/operations") return { format: "operations/1", operations: world.runs };
  if (path === "/console/repositories") return world.repositories;
  if (path === `/console/repositories/${at("auth")}/changes`) return world.history;
  if (path.endsWith("/changes")) return { changes: [], problem: "" };
  if (path === "/console/jobs") return { jobs: world.jobs, problem: "" };
  if (path === `/console/jobs/${SETTINGS}/question`)
    return {
      seen: "s1",
      question: {
        title: "Change the settings of auth?",
        lines: ["Project: sustenaut → none"],
        note: "It merges itself once its checks pass.",
        confirm: "Change it",
      },
    };
  if (path === `/console/jobs/${SETTINGS}/start`) {
    world.runs = [changing()];
    return { run: world.runs[0] };
  }
  if (path.endsWith("/withdraw")) {
    Object.assign(world.runs[0], { can: [], step: "Cancelling: its pull request is being closed" });
    return { run: world.runs[0] };
  }
  const one = world.runs.find((it) => path === `/console/jobs/runs/${it.id}`);
  if (one) return { run: one };
  if (path === "/console/jobs/runs") return { operations: world.runs, holds: [] };
}

Given("the engine knows auth, pubsec, notes and lab", async (world: World) => {
  const live = settings("sustenaut", "board protect govern deploy", ["KEYCLOAK_URL"]);
  world.repositories = {
    problem: "",
    repositories: [
      repository("auth", live, {
        jobs: [{ id: DEPLOY, values: { repository: at("auth") } }],
        grades: {
          overall: "C",
          quality: grade("B", { text: "Coverage is 71%", off: 1 }),
          security: grade("A"),
          delivery: grade("C", { text: "The last deploy failed", off: 2 }),
        },
        nightly: nightly("auth", "failed", 87),
      }),
      repository("lab", settings(""), { merged_by: "nobody" }),
      repository("notes", settings("sustenaut", "govern"), {
        private: true,
        merged_by: "package",
        grades: { overall: "D", quality: grade("D"), security: grade("A"), delivery: grade("A") },
        nightly: nightly("notes", "done", 5),
      }),
      repository("pubsec", settings("pub", "board protect govern queue"), {
        version: "1.2.0",
        merged_by: "setting",
        grades: { overall: "A", quality: grade("A"), security: grade("A"), delivery: grade("A") },
        nightly: nightly("pubsec", "running", 100),
      }),
    ],
  };
  const old = settings("old", "board");
  world.history = {
    problem: "",
    changes: [
      changed(6, live, live),
      changed(5, settings("sustenaut", "board protect govern"), live),
      changed(4, settings("", "board protect"), settings("sustenaut", "board protect govern")),
      changed(3, settings("", "board"), null),
      changed(2, null, old),
      changed(1, old, settings("", "board")),
    ],
  };
  Object.assign(world, { runs: [], jobs: [job], no: {}, asked: [] });
  const token = "dana.access.token";
  const { at: engine, stop } = await service((what, sent) => {
    const no = world.no[what.split("/").at(-1)!];
    if (what.startsWith("POST") && no) return { status: 409, body: JSON.stringify({ refused: no }) };
    if (what.endsWith("/start")) world.asked.push(sent);
    const body = answer(world, what);
    return { status: body ? 200 : 404, body: JSON.stringify(body ?? {}) };
  }, token);
  world.services = { convergence: engine };
  world.stops.push(stop);
  world.headers = {
    "x-forwarded-email": "dana@example.org",
    "x-forwarded-groups": "convergence",
    "x-forwarded-access-token": token,
  };
});
Given("the engine could not read lab", (world: World) => {
  world.repositories.problem = "Sustenaut/lab could not be read (RuntimeError).";
  Object.assign(world.repositories.repositories[1], {
    read: false,
    merged_by: "unknown",
    commit: "",
    subject: "",
    pushed: "",
  });
});
Given("merging pubsec applies Terraform", (world: World) => {
  world.repositories.repositories[3].merged_by = "held";
});
Given("the engine has read no repository", (world: World) => {
  world.repositories.repositories = [];
});
Given("the engine could not read the history", (world: World) => {
  world.history = { changes: [], problem: "The history of state.json could not be read (RuntimeError)." };
});
Given("a run about auth is going, and one ended", (world: World) => {
  const ended = { state: "done" as const, step: "Done", ended_at: "2026-12-27T08:05:00Z" };
  world.runs = [
    run("repository-job:d2", "Deploy auth", {}),
    run("repository-job:d1", "Check auth", ended),
    run("repository-job:d0", "Check notes", { ...ended, about: [at("notes")] }),
  ];
});

Given("the engine can change the settings", (world: World) => {
  world.jobs = [job, settingsJob];
  world.history.changes = [];
});
Given("the engine can't change the settings now", (world: World) => {
  world.jobs = [job, { ...settingsJob, blocked: "The state.json could not be read." }];
});
Given("the engine says no to the {word}: {string}", (world: World, what: string, no: string) => {
  world.no[what] = no;
});
Given("a change of the settings of auth waits for its checks", (world: World) => {
  world.runs = [changing()];
});
Given("the latest change was from {string} to {string}", (world: World, before: string, after: string) => {
  const [was, is] = [before, after].map((said) => {
    const [project, ...on] = said.split(" ");
    return settings(project === "-" ? "" : project, on.join(" "), ["KEYCLOAK_URL"]);
  });
  world.history.changes = [changed(7, was, is)];
});
When("they answer the question, if there is one", async (world: World) => {
  if (!world.no.question) await world.user.click(await screen.findByRole("button", { name: "Change it" }));
});
Then("the settings asked for are {string}", (world: World, said: string) => {
  expect(world.asked.map((it) => JSON.parse(it) as unknown)).toEqual([{ values: JSON.parse(said), seen: "s1" }]);
});
Then("no settings were asked for", (world: World) => {
  expect(world.asked).toEqual([]);
});

const links = (list: HTMLElement) =>
  within(list)
    .getAllByRole("link")
    .filter((it) => it.getAttribute("href")!.startsWith("/repositories/"))
    .map((it) => it.textContent);
const rowOf = async (name: string) => within((await screen.findByRole("link", { name })).closest("li")!);
const gradesOf = async (name: string) => (await rowOf(name)).queryAllByRole("button");
Then("{string} is graded {string}, overall {string}", async (_: World, name: string, said: string, overall: string) => {
  expect((await gradesOf(name)).map((it) => it.getAttribute("aria-label"))).toEqual(names(said));
  expect((await rowOf(name)).getByText(/Overall/).textContent).toBe(`→ Overall ${overall}`);
});
Then(
  "the {string} of {string} is explained as {string}",
  async (_: World, title: string, name: string, said: string) => {
    const button = (await gradesOf(name)).find((it) => it.getAttribute("aria-label")!.startsWith(title))!;
    const why = document.getElementById(button.getAttribute("aria-describedby")!)!;
    expect([...why.firstElementChild!.children].map((it) => it.textContent!.replace("−", " −")).join("; ")).toBe(said);
  },
);
Given("the engine gives no grades and no nightly", (world: World) => {
  for (const it of world.repositories.repositories) {
    delete it.grades;
    delete it.nightly;
  }
});
Then("{string} is not graded", async (_: World, name: string) => {
  expect(await gradesOf(name)).toEqual([]);
});
Then("the nightly of {string} is {string}", async (_: World, name: string, said: string) => {
  const found = (await rowOf(name)).getAllByRole("link").slice(1);
  expect(found.map((it) => it.firstChild!.textContent)).toEqual(names(said));
});
Then("the repositories under {string} are {string}", (_: World, project: string, said: string) =>
  waitFor(() => expect(links(screen.getByRole("list", { name: project }))).toEqual(names(said))),
);
const projects = () => screen.getAllByRole("heading", { level: 2 }).map((it) => it.textContent!);
Then("the projects are {string}", async (_: World, said: string) => {
  await waitFor(() => expect(names(projects().join(","))).toEqual(names(said)));
});
Then("the repositories shown are {string}", (_: World, said: string) =>
  waitFor(() => expect(projects().flatMap((name) => links(screen.getByRole("list", { name })))).toEqual(names(said))),
);
Then("the repository {string} says {string}", async (_: World, name: string, said: string) => {
  const row = (await screen.findByRole("link", { name })).closest("li");
  expect(row?.textContent).toContain(said);
});
Then("the setting {string} is {string}", async (_: World, title: string, said: string) => {
  const list = await screen.findByRole("list", { name: "Settings" });
  expect(within(within(list).getByText(title).closest("li")!).getByText(said)).toBeTruthy();
});
Then("the earlier changes are", async (_: World, table: DataTable) => {
  const list = await screen.findByRole("list", { name: "Earlier changes" });
  const said = [...list.children].map((li) =>
    [...li.children]
      .slice(0, -1)
      .map((it) => it.textContent)
      .join("; "),
  );
  expect(said).toEqual(table.hashes().map((row) => row.said));
});
Then("the runs about it are {string}", async (_: World, said: string) => {
  for (const title of names(said)) await screen.findByText(title);
  expect(screen.queryByText("Check notes")).toBeNull();
});
