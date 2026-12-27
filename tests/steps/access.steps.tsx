// Access inside the console, from the browser to the engine: the console drawn in jsdom, its real
// server, and a stand-in engine that answers what the engine's own /console/access paths would.
import { screen, waitFor, within } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";
import { After, Given, Then, When } from "quickpickle";
import { expect, vi } from "vitest";
import type { AccessView, ChangeView, LogEntry, PeoplePage, PersonView } from "../../packages/area-access/src/types";
import { service } from "./serving";

// The freeze's end is shown in the reader's own time zone: these scenarios read it in UTC.
process.env.TZ = "UTC";

type World = {
  user: ReturnType<typeof userEvent.setup>;
  headers?: Record<string, string>;
  services: Record<string, string>;
  stops: (() => void)[];
  asked: string[];
  access: AccessView;
  person: PersonView;
  people: PeoplePage;
  log: LogEntry[];
  refusal?: { refused: string; lines: string[] };
  states: ChangeView[];
  /** While it is there, the engine's answers wait for it. */
  wait?: Promise<void>;
  go?: () => void;
};

const OWNER = { address: "owner@example.eu", may_propose: true, why: "", may_remove: true };
const ANNA = {
  address: "anna@example.org",
  may_propose: false,
  why: "Changing access needs the access-proposer permission",
  may_remove: false,
};

const HOLDS = { data: ["data-read"], docs: ["docs-review"], "access-proposer": ["access-proposer"] };

const change = (step: string, ended: boolean, extra: Partial<ChangeView> = {}): ChangeView => ({
  id: "c1",
  kind: "person",
  subject: "bob@example.org",
  asked: [{ change: "join", address: "bob@example.org", set: "docs" }],
  lines: ["put bob@example.org in the set docs"],
  by: "owner@example.eu",
  started_at: "2026-12-10T20:59:00Z",
  step,
  ended,
  said: "",
  pull: { number: 12, url: "https://github.com/o/r/pull/12", branch: "access/person-c1" },
  run: step === "fulfilling" || step === "applied" ? "/runs/f1" : "",
  cancel: {},
  history: [],
  ...extra,
});

const TOKEN = "dana.access.token";
const ROOT = "/console/access";
const ended = (what: string, path: string) => what === `POST ${ROOT}${path}`;

/** What the engine answers, from the scenario's world. */
function answer(world: World, what: string, said: string): unknown {
  if (what === "GET /console/operations") return { format: "operations/1", operations: [] };
  if (what === `GET ${ROOT}`) return world.access;
  if (what.startsWith(`GET ${ROOT}/people`)) return world.people;
  if (what === `GET ${ROOT}/${world.person.slug}`) return world.person;
  if (what.endsWith("/log")) return { entries: world.log };
  if (ended(what, "/changes")) return world.refusal ?? change("opened", false, JSON.parse(said));
  if (ended(what, "/changes/c1/cancel"))
    return change("opened", false, { cancel: { by: "owner@example.eu", at: "now" } });
  // The states come one by one; the last one stays.
  if (what === `GET ${ROOT}/changes/c1`) return world.states.length > 1 ? world.states.shift() : world.states[0];
  if (what.startsWith(`POST ${ROOT}/re`)) return { id: "r1", run: "/runs/r1" };
}

Given("the team holds anna@example.org in data and bob@example.org in data and docs", async (world: World) => {
  const { at, asked, stop } = await service(
    (what, said) => {
      const body = answer(world, what, said);
      const status = body === undefined ? 404 : body === world.refusal ? 409 : 200;
      return { status, body: JSON.stringify(body ?? { detail: "config names nobody by that address" }) };
    },
    TOKEN,
    () => world.wait,
  );
  world.services = { convergence: at };
  world.asked = asked;
  world.stops.push(stop);
  world.headers = {
    "x-forwarded-email": "dana@example.org",
    "x-forwarded-groups": "",
    "x-forwarded-access-token": TOKEN,
  };
  world.states = [];
  world.log = [];
  world.access = {
    repository: "Sustenaut/release-state",
    controllers: ["owner@example.eu"],
    people: [
      { address: "anna@example.org", sets: ["data"] },
      { address: "bob@example.org", sets: ["data", "docs"] },
    ],
    sets: ["access-proposer", "data", "docs"],
    described: { docs: "Reviewers of docs" },
    holds: HOLDS,
    permissions: ["sustenaut.eu/data-read", "sustenaut.eu/docs-review", "sustenaut.eu/data-write"],
    blob: "b10b",
    commit: "c0ffee0000000000000000000000000000000000",
    viewer: ANNA,
    check: {
      state: "ready",
      summary: "the realm team holds the access config",
      lines: [],
      checked_at: "2026-12-10T20:30:00Z",
      fix: "",
    },
    holder: null,
  };
  world.people = {
    people: [
      {
        address: "anna@example.org",
        slug: "anna[at]example[dot]org",
        sets: ["data"],
        controller: false,
        switched_off: false,
      },
      {
        address: "bob@example.org",
        slug: "bob[at]example[dot]org",
        sets: ["data", "docs"],
        controller: false,
        switched_off: false,
      },
      { address: "owner@example.eu", slug: "owner[at]example[dot]eu", sets: [], controller: true, switched_off: false },
    ],
    total: 3,
    page: 1,
    pages: 2,
    domains: ["example.eu", "example.org"],
    sets: ["access-proposer", "data", "docs"],
    described: { docs: "Reviewers of docs" },
    holds: HOLDS,
  };
  world.person = {
    address: "bob@example.org",
    slug: "bob[at]example[dot]org",
    controller: false,
    sets: ["data", "docs"],
    available: ["access-proposer"],
    described: { docs: "Reviewers of docs" },
    holds: HOLDS,
    switched_off: false,
    removal: null,
    resend: null,
    viewer: ANNA,
    blob: "b10b",
    repository: "Sustenaut/release-state",
    holder: null,
  };
});

Given("bob@example.org was removed by the run {string}", (world: World, run: string) => {
  world.access.removals = {
    "bob@example.org": { kind: "remove", run, state: "done", ended: true, why: "", started_at: "2026-12-09T10:00:00Z" },
  };
});

Given("the engine knows them as a controller", (world: World) => {
  world.access.viewer = OWNER;
  world.person.viewer = OWNER;
});

Given("the engine could not read the access config: {string}", (world: World, why: string) => {
  world.access = { repository: "Sustenaut/release-state", problem: why };
});

Given("the engine refuses changes, saying {string} and {string}", (world: World, said: string, line: string) => {
  world.refusal = { refused: said, lines: [line] };
});

Given("a change by {string} is in flight", (world: World, by: string) => {
  const held = change("opened", false, { by });
  world.access.holder = held;
  world.person.holder = held;
  world.states = [held];
});

Given("the engine then reports the change {string}, then {string}", (world: World, a: string, b: string) => {
  world.states = [change(a, false), change(b, true, { said: b === "applied" ? "Applied by its Fulfil." : "" })];
});

Given(/^auth is frozen until (\d+):(\d+) today$/, (world: World, hour: string, minute: string) => {
  const end = new Date();
  end.setHours(Number(hour), Number(minute), 0, 0);
  const until = end.toISOString();
  const frozen = {
    what: "auth",
    until,
    said: `auth is being updated: access changes are paused until ${until.slice(11, 16)} UTC`,
  };
  world.access.frozen = frozen;
  world.person.frozen = frozen;
});

Given("the person is a controller", (world: World) => {
  world.person = {
    ...world.person,
    address: "owner@example.eu",
    slug: "owner[at]example[dot]eu",
    controller: true,
    sets: [],
  };
});

Given("the person was removed, the account deleted on {string} unless put back", (world: World, day: string) => {
  world.person.removal = {
    kind: "remove",
    run: "/runs/r0",
    state: "done",
    ended: true,
    why: "",
    started_at: "2026-12-09T10:00:00Z",
    switched_off_at: "2026-12-09T10:01:00Z",
    deleted_on: day,
    sets: ["data", "docs"],
    pull: { queued: true },
  };
});

Given("the person's log holds a commit, a run and a problem", (world: World) => {
  world.log = [
    { type: "problem", at: "", said: "GitHub would not give the history (403)" },
    {
      type: "run",
      at: "2026-12-09T10:00:00Z",
      title: "Remove person",
      state: "done",
      ended: true,
      run: "/runs/r0",
      by: "owner@example.eu",
    },
    {
      type: "commit",
      at: "2026-12-08T10:00:00Z",
      sha: "abc123abc123abc123",
      url: "https://github.com/o/r/commit/abc123",
      title: "access: put bob@example.org in docs",
      before: ["data"],
      after: ["data", "docs"],
      fulfil: { id: "f0", state: "done", url: "/runs/f0" },
    },
  ];
});

Given("their sign-in has ended at the engine", (world: World) => {
  world.headers!["x-forwarded-access-token"] = "an.old.token";
});
const down = (world: World) => {
  vi.spyOn(console, "error").mockImplementation(() => undefined); // the server's log says why
  world.services = { convergence: "http://127.0.0.1:1" };
};
Given("the engine is down", down);
When("the engine goes down", down);
When("the network goes before they open the tab {string}", async (world: World, name: string) => {
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("no network")));
  await world.user.click(screen.getByRole("tab", { name }));
});
When(
  "something answers with {int} before they open the tab {string}",
  async (world: World, status: number, name: string) => {
    vi.stubGlobal("fetch", async () => new Response("<p>gateway</p>", { status }));
    await world.user.click(screen.getByRole("tab", { name }));
  },
);

Given("today is {string}", (_: World, day: string) => {
  vi.useFakeTimers({ toFake: ["Date"], now: Date.parse(day) });
});
After(async () => {
  vi.useRealTimers();
});

const slow = (world: World) => {
  world.wait = new Promise((go) => (world.go = go));
  world.stops.unshift(world.go!);
};
Given("the engine takes its time", slow);
const joined = (world: World) => {
  const carl = { address: "carl@example.org", slug: "carl[at]example[dot]org", sets: ["docs"] };
  world.people = {
    ...world.people,
    people: [...world.people.people, { ...carl, controller: false, switched_off: false }],
  };
};
Given("the engine takes its time, and now holds carl@example.org too", (world: World) => {
  slow(world);
  joined(world);
});
Given(
  "the engine now holds carl@example.org too, and answers at once, but not what it was asked before",
  (world: World) => {
    joined(world);
    world.wait = undefined;
  },
);
When("the engine answers", (world: World) => {
  world.go!();
  world.wait = undefined;
});

const reading = (name: string) => screen.getByRole("tab", { name }).querySelector("[data-busy]");
Then("the tab {string} shows that it is reading", async (_w: World, name: string) => {
  await waitFor(() => expect(reading(name)).not.toBeNull());
});
Then("no tab shows that it is reading", async () => {
  await waitFor(() => expect(document.querySelector("[data-busy]")).toBeNull());
});
Then("there is no row {string}", (_w: World, name: string) =>
  waitFor(() => expect(screen.queryByRole("link", { name })).toBeNull()),
);

When("they open the tab {string}", async (world: World, name: string) => {
  await world.user.click(await screen.findByRole("tab", { name }));
});

When("they type {string} as {string}", async (world: World, text: string, label: string) => {
  const field = await screen.findByLabelText(label);
  await world.user.clear(field);
  await world.user.type(field, text);
});

When("they choose {string} as {string}", async (world: World, option: string, label: string) => {
  // What a list offers may come with the engine's answer.
  const list = () => screen.getAllByLabelText<HTMLSelectElement>(label).at(-1)!;
  await waitFor(() => expect([...list().options].flatMap((o) => [o.value, o.text])).toContain(option));
  await world.user.selectOptions(list(), option);
});

When("they tick {string}", async (world: World, label: string) => {
  await world.user.click(await screen.findByRole("checkbox", { name: label }));
});

When("they confirm", async (world: World) => {
  const dialog = await screen.findByRole("dialog");
  await world.user.click(within(dialog).getByRole("button", { name: "Confirm and apply" }));
});

When(
  "they open {string}, type {string} and press {string}",
  async (world: World, summary: string, typed: string, button: string) => {
    await world.user.click(await screen.findByText(summary));
    await world.user.type(screen.getByLabelText(new RegExp(`^Type ${typed}`)), typed);
    await world.user.click(await screen.findByRole("button", { name: button }));
  },
);

Then("the tab {string} is open", (_w: World, name: string) =>
  waitFor(() => expect(screen.getByRole("tab", { name }).getAttribute("aria-selected")).toBe("true")),
);

Then("the tab {string} is disabled, saying {string}", async (_w: World, name: string, why: string) => {
  const tab = await screen.findByRole("tab", { name: new RegExp(`^${name}`) });
  await waitFor(() => expect(tab.getAttribute("aria-disabled")).toBe("true"));
  expect(tab.getAttribute("title")).toContain(why);
});

Then("the engine was asked {string}", async (world: World, call: string) => {
  await waitFor(() => expect(world.asked).toContain(call));
});

Then("the engine was not asked to change anything", (world: World) => {
  expect(world.asked.filter((c) => c.startsWith("POST "))).toEqual([]);
});

Then(
  "the row {string} links to {string} and has dots in {string}",
  async (world: World, name: string, href: string, sets: string) => {
    const link = await screen.findByRole("link", { name });
    expect(link.getAttribute("href")).toBe(href);
    const dots = within(link.closest("tr")!)
      .queryAllByRole("img")
      .map((d) => d.getAttribute("aria-label"))
      .filter((label) => label?.startsWith("in "));
    expect(dots).toEqual(sets ? sets.split(", ").map((s) => `in ${s}`) : []);
  },
);

Then("the row {string} has rings in {string}", async (world: World, name: string, sets: string) => {
  const link = await screen.findByRole("link", { name });
  const rings = within(link.closest("tr")!)
    .queryAllByRole("img")
    .map((d) => d.getAttribute("aria-label"))
    .filter((label) => label?.endsWith(" as a controller"));
  expect(rings).toEqual(sets ? sets.split(", ").map((s) => `has ${s} as a controller`) : []);
});

Then("the filter row {string} is the search {string}", async (_w: World, testId: string, name: string) => {
  expect(await screen.findByTestId(testId)).toBe(await screen.findByRole("search", { name }));
});

Then("the filter row's name field, domain list and Sets button are each the shared control height", async () => {
  const row = await screen.findByTestId("team-filters");
  await within(row).findByText(/^Sets/);
  expect(within(row).getByLabelText("Name").className).toMatch(/\bmin-h-control\b/);
  expect(within(row).getByLabelText("Domain").className).toMatch(/\bmin-h-control\b/);
  expect(row.querySelector("summary")!.className).toMatch(/\bh-control\b/);
});

Then("the tab {string} shows the warning icon", async (_w: World, name: string) => {
  expect((await screen.findByRole("tab", { name })).querySelector('svg[data-icon="warning"]')).not.toBeNull();
});

Then("the help for {string} says {string}", async (_w: World, field: string, text: string) => {
  const mark = await screen.findByRole("button", { name: `Help: ${field}` });
  expect(document.getElementById(mark.getAttribute("aria-describedby")!)?.textContent).toBe(text);
});

Then("the button {string} is disabled, saying {string}", async (_w: World, name: string, why: string) => {
  const button = await screen.findByRole("button", { name });
  expect(button.getAttribute("aria-disabled")).toBe("true");
  expect(document.getElementById(button.getAttribute("aria-describedby")!)?.textContent).toBe(why);
});

Then("there is no button {string}", (_w: World, name: string) => {
  expect(screen.queryByRole("button", { name })).toBeNull();
});
Then("there is no link {string}", (_w: World, name: string) => {
  expect(screen.queryByRole("link", { name })).toBeNull();
});

Then("the dialog lists {string} and {string}", async (_w: World, a: string, b: string) => {
  const items = within(await screen.findByRole("dialog"))
    .getAllByRole("listitem")
    .map((li) => li.textContent);
  expect(items).toEqual([a, b]);
});

Then("a spinner shows the change in flight", async () => {
  await screen.findByRole("progressbar", { name: "In flight" });
});

Then("the spinner is gone", async () => {
  await waitFor(() => expect(screen.queryByRole("progressbar")).toBeNull());
});

Then("the log was read {int} times", async (world: World, n: number) => {
  await waitFor(() => expect(world.asked.filter((c) => c.endsWith("/log")).length).toBe(n));
});

Then(/^the button "([^"]*)" is (enabled|disabled)$/, async (_: World, name: string, is: string) => {
  const button = (await screen.findByRole("button", { name })) as HTMLButtonElement;
  expect(button.disabled || button.getAttribute("aria-disabled") === "true").toBe(is === "disabled");
});
