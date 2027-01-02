// The network inside the console: a stand-in engine that answers as its /console/network/code does,
// and a stand-in for pgraph's drawing, which needs WebGL: it keeps what it was given to draw, and
// what the page asked of it, so a step can click a node as the canvas would.
import { layout, type LayoutName, type Placed, type View } from "@sustenaut/pgraph";
import type { Drawing } from "@sustenaut/pgraph/draw";
import { act, screen, waitFor, within } from "@testing-library/react";
import { Given, Then, When } from "quickpickle";
import { expect, vi } from "vitest";
import { names, service } from "./serving";

const picture = vi.hoisted(() => ({
  fail: false,
  view: undefined as View | undefined,
  placed: undefined as Placed | undefined,
  selected: null as string | null,
  draws: 0,
  handlers: {} as Record<string, (key: string | null) => void>,
}));
vi.mock("@sustenaut/pgraph/draw", () => ({
  draw: (_canvas: HTMLElement, _icons: HTMLElement, v: View, placed: Placed): Drawing => {
    if (picture.fail) throw new Error("no WebGL");
    Object.assign(picture, { view: v, placed, selected: null, handlers: {}, draws: picture.draws + 1 });
    return {
      select: (key) => void (picture.selected = key),
      focus: () => undefined,
      on: (event, handler) => void (picture.handlers[event] = handler),
      kill: () => undefined,
    };
  },
}));

type World = {
  headers?: Record<string, string>;
  services: Record<string, string>;
  stops: (() => void)[];
  graph: Record<string, unknown>;
  refused?: string;
};

const node = (id: string, kind: string, label: string, parent?: string) => ({
  id: `code:${id}`,
  kind,
  label,
  ...(parent && { parent: `code:${parent}` }),
  fields: kind === "package" ? { cublets: [`${label}.one`] } : {},
});
const KINDS = {
  format: 1,
  layer: "code",
  hosts: ["github.com"],
  kinds: {
    package: { label: "package", icon: "package", sections: [{ title: "Cublets", field: "cublets", show: "list" }] },
    cublet: { label: "cublet", icon: "puzzle" },
  },
  links: { uses: { label: "uses" } },
};

Given("the engine has the graph of alpha and beta", async (world: World) => {
  Object.assign(picture, { fail: false, view: undefined, draws: 0 });
  world.refused = undefined;
  world.graph = {
    format: 1,
    layer: "code",
    nodes: [
      node("package/alpha", "package", "alpha"),
      node("cublet/alpha.one", "cublet", "one", "package/alpha"),
      node("cublet/alpha.two", "cublet", "two", "package/alpha"),
      node("package/beta", "package", "beta"),
      node("cublet/beta.ids", "cublet", "beta.ids", "package/beta"),
    ],
    links: [{ source: "code:cublet/alpha.one", target: "code:cublet/beta.ids", kind: "uses" }],
  };
  const token = "dana.access.token";
  const { at, stop } = await service((what) => {
    if (what.startsWith("GET /console/operations"))
      return { status: 200, body: JSON.stringify({ format: "operations/1", operations: [] }) };
    if (what !== "GET /console/network/code") return { status: 404, body: "{}" };
    if (world.refused) return { status: 503, body: JSON.stringify({ refused: world.refused }) };
    return { status: 200, body: JSON.stringify({ graph: world.graph, kinds: KINDS, commit: "abcdef1234" }) };
  }, token);
  world.services = { convergence: at };
  world.stops.push(stop);
  world.headers = {
    "x-forwarded-email": "dana@example.org",
    "x-forwarded-groups": "",
    "x-forwarded-access-token": token,
  };
});
Given("the engine says {string}", (world: World, said: string) => {
  world.refused = said;
});
Given("the graph file is of format {int}", (world: World, format: number) => {
  world.graph.format = format;
});
Given("the browser can't draw the picture", () => {
  picture.fail = true;
});

const shown = () => within(screen.getByRole("region", { name: "Shown here" }));
const side = () => screen.getByRole("complementary", { name: "About the node" });
const keyOf = (label: string) => picture.view!.nodes.find((n) => n.attrs.label === label)!.key;

Then("the nodes shown are {string}", (_: World, said: string) =>
  waitFor(() =>
    expect(
      shown()
        .getAllByRole("listitem")
        .map((li) => li.querySelector("button")!.textContent),
    ).toEqual(names(said)),
  ),
);
Then("the places above are {string}", (_: World, said: string) =>
  waitFor(() =>
    expect(
      within(screen.getByRole("navigation", { name: "Where in the network" }))
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(names(said)),
  ),
);
Then("the side says {string}", (_: World, said: string) => waitFor(() => expect(side().textContent).toContain(said)));
When(
  "they press {string} in the side",
  async (world: World & { user: { click: (e: Element) => Promise<void> } }, name: string) => {
    await waitFor(() => within(side()).getByRole("button", { name }));
    await world.user.click(within(side()).getByRole("button", { name }));
  },
);
When("they click {string} in the picture", async (_: World, label: string) => {
  await waitFor(() => expect(picture.view).toBeDefined());
  act(() => picture.handlers.pick(keyOf(label)));
});
When("they click nothing in the picture", () => {
  act(() => picture.handlers.pick(null));
});
When("they double-click {string} in the picture", async (_: World, label: string) => {
  await waitFor(() => expect(picture.view?.nodes.some((n) => n.attrs.label === label)).toBe(true));
  act(() => picture.handlers.open(keyOf(label)));
});
Then("the picture marks {string}", (_: World, label: string) =>
  waitFor(() => expect(picture.selected).toBe(keyOf(label))),
);
Then("the picture is drawn {string}", (_: World, name: string) =>
  waitFor(() => expect(picture.placed).toEqual(layout(name as LayoutName, picture.view!))),
);
Then("the picture is drawn {int} time(s)", (_: World, times: number) =>
  waitFor(() => expect(picture.draws).toBe(times)),
);
