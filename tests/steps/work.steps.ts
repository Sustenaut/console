// What runs at a service, as the engine says it (GET /console/operations): a stand-in service that
// knows one token, and what the console makes of its answer.
import { screen, waitFor, within } from "@testing-library/react";
import { After, Before, Given, Then, When } from "quickpickle";
import { expect, vi } from "vitest";
import { service } from "./serving";

type World = {
  headers?: Record<string, string>;
  services: Record<string, string>;
  stops: (() => void)[];
  operations: Record<string, unknown>[];
  asked: string[];
};

Before(async (world: World) => {
  Object.assign(world, { services: {}, stops: [] });
});
After(async (world: World) => world.stops.forEach((stop) => stop()));

const TOKEN = "dana.access.token";
const ago = (hours: number) => new Date(Date.now() - hours * 3600_000).toISOString();
const operation = (id: string, title: string, more: Record<string, unknown> = {}) => ({
  id,
  title,
  area: "maintenance",
  state: "running",
  step: "Open: Container started",
  steps: [
    { name: "Open: Job made", state: "done", at: ago(0) },
    { name: "Open: Container started", state: "running", at: ago(0), said: "its pod is Pending" },
    { name: "Open: Script run", state: "waiting" },
  ],
  by: "owner@example.org",
  reason: "fix a client",
  since: ago(0),
  expected_end: ago(-1),
  ended_at: null,
  why: "",
  journal: "/freezes",
  retry: null,
  ...more,
});

const serve = async (world: World, status: number, body: () => string) => {
  const { at, asked, stop } = await service(() => ({ status, body: body() }), TOKEN);
  world.services = { convergence: at };
  world.asked = asked;
  world.stops.push(stop);
  world.headers = { ...world.headers, "x-forwarded-access-token": TOKEN };
};
const works = (world: World, ...operations: Record<string, unknown>[]) => {
  world.operations = operations;
  return serve(world, 200, () => JSON.stringify({ format: "operations/1", operations: world.operations }));
};

Given("the engine is opening an admin window", (world: World) =>
  works(world, operation("window:f1", "Admin window of auth")),
);
Given("the engine could not close an admin window", (world: World) =>
  works(
    world,
    operation("window:f1", "Admin window of auth", {
      state: "failed",
      step: "Not closed",
      why: "the API server said 403",
      reason: "",
      retry: { action: "window.close", href: "/freezes/f1/close" },
    }),
  ),
);
Given("the engine says it belongs to {string}", (world: World, area: string) => {
  world.operations = world.operations.map((o) => ({ ...o, area }));
});
Given("the engine ended a freeze {int} hour(s) ago", (world: World, hours: number) =>
  works(world, operation("freeze:f0", "Freeze of auth", { state: "done", step: "Ended", ended_at: ago(hours) })),
);
Given("the engine ended a freeze before it kept the time", (world: World) =>
  works(world, operation("freeze:f0", "Freeze of auth", { state: "done", step: "Ended" })),
);
const RUN = "https://github.com/Sustenaut/release-controlplane/actions/runs/5555";
Given("the engine has a release wave {string} at {string}", (world: World, state: string, step: string) =>
  works(
    world,
    operation("wave:w1", "Release wave of 2 packages", {
      area: "releases",
      state,
      step,
      steps: [
        { name: "pubrel 0.9.4", state: "stopped", said: "left out: its main moved, so the next wave plans it again" },
        { name: "pubfleet 0.13.1", state },
      ],
      reason: "",
      expected_end: null,
      journal: RUN,
    }),
  ),
);
Given("the engine's work links to {string}", (world: World, journal: string) =>
  works(world, operation("window:f1", "Admin window of auth", { journal })),
);
Given(/^the engine answers (\d+) with '(.*)'$/, (world: World, status: number, body: string) => {
  vi.spyOn(console, "error").mockImplementation(() => undefined); // the server's log says why
  return serve(world, Number(status), () => body);
});
Given("the engine answers with more than a million bytes", (world: World) => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  // Sound but for its length, so that only the length can be what is wrong.
  return serve(world, 200, () =>
    JSON.stringify({ format: "operations/1", operations: [], more: "x".repeat(1_000_001) }),
  );
});
Given("the engine does not know the person's token", async (world: World) => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  await works(world);
  world.headers = { ...world.headers, "x-forwarded-access-token": "someone.elses.token" };
});

When("the window opens", (world: World) => {
  const [{ area }] = world.operations;
  world.operations = [operation("window:f1", "Admin window of auth", { step: "Open until 11:00", area })];
});
When("the page is hidden and shown again", async (world: World) => {
  await waitFor(() => expect(world.asked).toHaveLength(1));
  await within(await work()).findByText("Ended");
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  document.dispatchEvent(new Event("visibilitychange"));
  hidden.mockReturnValue(false);
  document.dispatchEvent(new Event("visibilitychange"));
});

const work = () => screen.findByRole("region", { name: "Running and lately ended" });

Then("the work {string} is {string} at {string}", async (_: World, title: string, state: string, step: string) => {
  const piece = within(await work())
    .getByRole("heading", { name: title })
    .closest("article")!;
  await waitFor(() =>
    expect([piece.dataset.state, within(piece).getByRole("status").textContent]).toEqual([state, step]),
  );
});
Then("the work says {string}", async (_: World, text: string) => {
  expect((await work()).textContent).toContain(text);
});
Then(
  "the work's link {string} goes to {string} on the engine, in a new tab",
  async (world: World, name: string, path: string) => {
    const link = within(await work()).getByRole("link", { name: new RegExp(`^${name}`) }) as HTMLAnchorElement;
    expect([link.href, link.target, link.rel]).toEqual([`${world.services.convergence}${path}`, "_blank", "noopener"]);
  },
);
Then("the work's link {string} goes to its run on GitHub, in a new tab", async (_: World, name: string) => {
  const link = within(await work()).getByRole("link", { name: new RegExp(`^${name}`) }) as HTMLAnchorElement;
  expect([link.href, link.target, link.rel]).toEqual([RUN, "_blank", "noopener"]);
});
Then(/^no (?:other area's )?work is shown$/, async (world: World) => {
  await waitFor(() => expect(world.asked[0]).toBe("GET /console/operations"));
  await new Promise((r) => setTimeout(r, 50)); // its answer has been drawn by now
  expect(screen.queryByRole("region", { name: "Running and lately ended" })).toBeNull();
});
Then("the engine is asked {int} times", (world: World, times: number) =>
  waitFor(() => expect(world.asked).toHaveLength(times)),
);
Then("the engine is asked once, and no more while they look", async (world: World) => {
  await new Promise((r) => setTimeout(r, 200)); // moving work is read again well within this
  expect(world.asked).toHaveLength(1);
});
