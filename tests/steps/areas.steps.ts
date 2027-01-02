import { offered, problems, type Action, type Area, type OfferedArea } from "@console/contract";
import { Given, Then, When, type DataTable } from "quickpickle";
import { readdirSync, readFileSync } from "node:fs";
import { expect } from "vitest";
import { areas } from "../../app/src/areas";
import { names } from "./serving";

type World = {
  areas?: Area[];
  found?: string[];
  offered?: OfferedArea[];
  imports: (name: string) => [string, string][];
  sites: Record<string, string>;
};

const action = (id: string, permissions: string[] = [], site = "engine"): Action => ({
  id,
  title: id,
  help: "",
  permissions,
  at: { site, path: "/" },
});
const area = (key: string, actions: Action[], watch?: string): Area => ({
  key,
  label: key,
  about: "",
  icon: "health",
  actions,
  ...(watch && { watch: { what: "", action: watch } }),
});
const add = (world: World, one: Area) => {
  world.areas = [...(world.areas ?? []), one];
};

Given("an area {string} with the action {string}", (world: World, key: string, id: string) =>
  add(world, area(key, [action(id)])),
);
Given(
  "an area {string} with the action {string}, watching {string}",
  (world: World, key: string, id: string, w: string) => add(world, area(key, [action(id)], w)),
);
Given("an area {string} with the action {string} in the console", (world: World, key: string, id: string) =>
  add(world, area(key, [{ ...action(id), at: { path: `/${key}` } }])),
);
Given("the instance has the sites {string}", (world: World, sites: string) => {
  world.sites = Object.fromEntries(names(sites).map((s) => [s, `https://${s}.example.org`]));
});

When("the console's own areas are checked", (world: World) => {
  world.found = problems(areas);
});
When("the areas are checked", (world: World) => {
  world.found = problems(world.areas!);
});
const look = (world: World, roles: string, actions: Action[]) => {
  world.offered = offered([area("odd", actions)], { name: "", permissions: names(roles), sites: world.sites });
};
When("a person holding {string} looks for an action on {string}", (world: World, roles: string, site: string) =>
  look(world, roles, [action("odd.open", [], site)]),
);
When(
  "a person holding {string} looks for an action for the roles {string}",
  (world: World, roles: string, needs: string) =>
    look(world, roles, [action("odd.open"), action("odd.run", names(needs))]),
);

Then("there are no problems", (world: World) => {
  expect(world.found).toEqual([]);
});
Then("the problems are", (world: World, table: DataTable) => {
  expect(world.found).toEqual(table.raw().map(([line]) => line));
});
Then("they are offered {string}", (world: World, ids: string) => {
  expect(world.offered!.flatMap((a) => a.actions.map((x) => x.id))).toEqual(names(ids));
});
When("a person looks for the area {string}", (world: World, key: string) => {
  const all = offered(areas, { name: "", permissions: [], sites: world.sites });
  world.offered = all.filter((a) => a.key === key);
});
Then("its actions are inside the console", (world: World) => {
  const [{ href, actions }] = world.offered!;
  expect(actions.map((a) => a.inside && a.href.startsWith(`${href}?`))).toEqual(actions.map(() => true));
});
Then("it is blocked, saying {string}", (world: World, said: string) => {
  expect(world.offered![0].actions.map((a) => a.blocked)).toEqual([undefined, said]);
});

// The borders between the packages: read from the source, so a crossing fails here whatever it is for.
const packages = readdirSync("packages").filter((p) => p.startsWith("area-"));
const importsOf = (name: string) =>
  readdirSync(`packages/${name}/src`, { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f))
    .flatMap((file) => {
      const source = readFileSync(`packages/${name}/src/${file}`, "utf8");
      return [...source.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)].map((m): [string, string] => [
        file,
        m[1],
      ]);
    });
const crossings = (world: World, name: string, allowed: string[]) =>
  world
    .imports(name)
    .filter(([, from]) => !allowed.includes(from) && !(from.startsWith("./") && !from.includes("..")))
    .map(([file, from]) => `${name}/src/${file} imports ${from}`);
When("the packages' imports are read", (world: World) => {
  const read = new Map([...packages, "contract", "frame", "jobs"].map((p) => [p, importsOf(p)]));
  world.imports = (name) => read.get(name)!;
});
Then("every area package imports only {string}", (world: World, allowed: string) => {
  expect(packages.length).toBeGreaterThan(0);
  expect(packages.flatMap((p) => crossings(world, p, names(allowed)))).toEqual([]);
});
Then("the {word} package imports only {string}", (world: World, name: string, allowed: string) => {
  expect(crossings(world, name, names(allowed))).toEqual([]);
});
Then("every area package is in the console", () => {
  expect(areas.map((a) => `area-${a.key}`).sort()).toEqual(packages.sort());
});
