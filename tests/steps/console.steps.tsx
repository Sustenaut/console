import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { After, Before, Given, Then, When } from "quickpickle";
import { expect, vi } from "vitest";
import { areas } from "../../app/src/areas";
import { Console } from "../../app/src/Console";
import { ask, names, SITES, type Asked } from "./serving";

// The browser's fetch goes to the real server with the headers the browser and the sign-in proxy add.
const HERE = { host: "console.example.org", origin: "https://console.example.org" };
type World = {
  services?: Record<string, string>;
  traded?: Asked["traded"];
  signIn?: Asked["signIn"];
  headers?: Record<string, string>;
  opened: string[];
  /** The site this page was left for. */
  went?: string;
  grew: number;
  /** How long between two looks while something moves, in milliseconds. */
  pace?: number;
  device?: EventTarget & { matches: boolean };
  user: ReturnType<typeof userEvent.setup>;
};

Before(async (world: World) => {
  localStorage.clear();
  history.replaceState(null, "", "/");
  document.title = "";
  delete document.documentElement.dataset.theme;
  Object.assign(world, { headers: undefined, opened: [], went: undefined, pace: undefined, user: userEvent.setup() });
  vi.stubGlobal("scrollTo", () => undefined);
  vi.stubGlobal("open", (href: string, target: string, features: string) => {
    if (target === "_self") return void (world.went = href); // the page is left for it
    expect([target, features]).toEqual(["_blank", "noopener"]);
    world.opened.push(href);
  });
  // The server under test runs in this process too: what it asks a service goes out as it is.
  const real = globalThis.fetch;
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    if (path.startsWith("http://127.0.0.1:")) return real(path, init);
    const { method, body } = init ?? {};
    const headers = { ...world.headers, ...HERE, ...(init?.headers as Record<string, string>) };
    const { services, traded, signIn } = world;
    const a = await ask({ method, path, headers, body: body as string, sites: SITES, services, traded, signIn });
    return new Response(a.body, { status: a.status });
  });
});
After(async () => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** A device for which the media queries that hold `what` match, and that can change its mind. */
const device = (what: string) => {
  const query = Object.assign(new EventTarget(), { matches: true });
  const other = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal("matchMedia", (asked: string) => (asked.includes(what) ? query : other));
  return query;
};
const theSwitch = () => screen.getByRole("switch", { name: "Dark mode" });

const heading = () => screen.findByRole("heading", { level: 1 });
// Read again at once while something moves, and not again within a scenario otherwise.
const open = async ({ pace = 10 }: World) => {
  const soon = (moving: boolean) => (moving ? pace : 60_000);
  render(<Console areas={areas} pace={soon} />);
  await heading();
};
const sidebar = () => within(screen.getByRole("navigation", { name: "Areas" }));

Given("{string} holds the roles {string}", (world: World, email: string, roles: string) => {
  world.headers = { "x-forwarded-email": email, "x-forwarded-groups": roles };
});
Given("nobody is signed in", () => undefined);
Given("the server answers with a {int}", (_: World, status: number) => {
  vi.stubGlobal("fetch", async () => new Response("", { status }));
});
Given("the server can't be reached", () => {
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("no network")));
});
Given("their browser refuses to store anything", () => {
  const refuse = () => {
    throw new DOMException("denied", "SecurityError");
  };
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(refuse);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(refuse);
});
Given("their device is dark", (world: World) => {
  world.device = device("dark");
});
When("their device turns light", (world: World) =>
  act(() => {
    world.device!.matches = false;
    world.device!.dispatchEvent(new Event("change"));
  }),
);
When("they press the dark mode switch", (world: World) => world.user.click(theSwitch()));
Then(/^dark mode is (on|off), (by their choice|as their device is)$/, (_: World, is: string, why: string) => {
  const theme = is === "on" ? "dark" : "light";
  expect(theSwitch().getAttribute("aria-checked")).toBe(String(is === "on"));
  expect(document.documentElement.dataset.theme).toBe(why === "by their choice" ? theme : undefined);
});
Given("they are on a phone", () => {
  device("max-width");
});

When("they open {string}", async (world: World, path: string) => {
  history.replaceState(null, "", path);
  await open(world);
  world.grew = history.length;
});
When("they load the page again", async (world: World) => {
  cleanup();
  delete document.documentElement.dataset.theme;
  vi.resetModules();
  await import("@sustenaut/frame/early"); // what the page's head runs
  await open(world);
});
When("they press {string}", async (world: World, name: string) =>
  world.user.click(await screen.findByRole("button", { name })),
);
When("they follow {string}", async (world: World, name: string) =>
  world.user.click(await screen.findByRole("link", { name })),
);
When("they follow {string} in the sidebar", (world: World, name: string) =>
  world.user.click(sidebar().getByRole("link", { name })),
);
When("they follow {string} in the breadcrumbs", (world: World, name: string) =>
  world.user.click(within(screen.getByRole("navigation", { name: "Breadcrumb" })).getByRole("link", { name })),
);
When("they press Ctrl and follow {string} in the sidebar", async (world: World, name: string) => {
  await world.user.keyboard("{Control>}");
  await world.user.click(sidebar().getByRole("link", { name }));
  await world.user.keyboard("{/Control}");
});
When("they go back", () => act(() => history.back()));
When("they search for {string} and press Enter", async (world: World, typed: string) => {
  await world.user.keyboard("{Control>}k{/Control}");
  await world.user.type(screen.getByRole("combobox"), `${typed}{Enter}`);
});

Then("the page is headed {string}", (_: World, text: string) =>
  waitFor(() => expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(text)),
);
Then("the page says {string}", (_: World, text: string) =>
  waitFor(() => expect(document.body.textContent).toContain(text)),
);
/** What a button says when they point at it is not in sight. */
const inSight = () => {
  const page = document.body.cloneNode(true) as HTMLElement;
  page.querySelectorAll("[role=tooltip]").forEach((tip) => tip.remove());
  return page.textContent!;
};
Then("the page says {string} once", (_: World, text: string) =>
  waitFor(() => expect(inSight().split(text)).toHaveLength(2)),
);
Then("the page does not say {string}", (_: World, text: string) => {
  expect(document.body.textContent).not.toContain(text);
});
Then("the sidebar lists {string}", (_: World, labels: string) => {
  expect(
    sidebar()
      .getAllByRole("link")
      .map((a) => a.textContent),
  ).toEqual(names(labels));
});
Then("the breadcrumbs are {string}", (_: World, labels: string) => {
  const crumbs = within(screen.getByRole("navigation", { name: "Breadcrumb" })).getAllByRole("listitem");
  expect(crumbs.map((c) => c.textContent?.replace("›", "").trim())).toEqual(names(labels));
});
const link = async (name: string) => {
  const begins = (said: string) => said.startsWith(name); // "…, opens in a new tab" may follow
  return (await screen.findAllByRole("link", { name: begins }))[0] as HTMLAnchorElement;
};
Then("the link {string} goes to {string}", async (_: World, name: string, href: string) => {
  expect((await link(name)).getAttribute("href")).toBe(href);
});
Then("the link {string} goes to {string} in a new tab", async (_: World, name: string, href: string) => {
  const to = await link(name);
  expect([to.href, to.target, to.rel]).toEqual([href, "_blank", "noopener"]);
});
Then("the row of {string} is one link, named by its title and told by its help", (_: World, title: string) => {
  const link = screen.getByRole("link", { name: title });
  const row = link.closest("li")!;
  expect(link.textContent).toBe(row.textContent);
  const help = document.getElementById(link.getAttribute("aria-describedby")!)!;
  expect(link.textContent).toBe(title + help.textContent);
});
Then("there is a button {string}", async (_: World, name: string) => {
  await screen.findByRole("button", { name });
});
// Waits: a page tidies its address just after it is drawn.
Then("the address is {string}", (_: World, path: string) =>
  waitFor(() => expect(location.pathname + location.search + location.hash).toBe(path)),
);
Then("the window is titled {string}", (_: World, title: string) => {
  expect(document.title).toBe(title);
});
Then("the page has the focus", () => {
  expect(document.activeElement?.id).toBe("page");
});
Then("the browser's history has not grown", (world: World) => {
  expect(history.length).toBe(world.grew);
});
Then("they are taken to {string}", (world: World, href: string) => waitFor(() => expect(world.went).toBe(href)));
Then("they are not taken anywhere", (world: World) => {
  expect(world.went).toBeUndefined();
});
Then("{string} opens in a new tab", (world: World, href: string) => {
  expect(world.opened).toEqual([href]);
});
