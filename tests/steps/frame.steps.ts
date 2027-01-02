// An app on the frame that is not the console, to show what the frame does for any app.
import type { Area } from "@sustenaut/frame";
import { createHandler, type Asked as Given, type Serves } from "@sustenaut/frame/server";
import { Then, When } from "quickpickle";
import { expect, vi } from "vitest";
import { ask, type Answer } from "./serving";

type Kept = { token: string };
type World = { given?: Given<Kept>[]; answer: Answer; answers?: Answer[]; refused?: string };

const TOKEN = "gho_only-for-handlers";
const area = (key: string, path = `/${key}`): Area => ({
  key,
  label: key,
  about: "",
  icon: "workspace",
  actions: [{ id: `${key}.see`, title: "See", help: "", permissions: [], at: { path } }],
});

function desk(world: World, more: Partial<Serves<Kept>> = {}) {
  const given: Given<Kept>[] = (world.given = []);
  const note = (asked: Given<Kept>) => {
    given.push(asked);
    return { status: 200, body: "{}" };
  };
  const fails = () => Promise.reject(new Error(`no answer to ${TOKEN.slice(0, 4)}`));
  return (publicDir: string) =>
    createHandler<Kept>({
      called: "the desk",
      publicDir,
      areas: [area("spaces")],
      sites: { notes: "https://notes.example.org" },
      // More than it should say: what the browser is told is the frame's to choose.
      who: async ({ headers: { cookie } }) =>
        cookie === "desk=dana"
          ? { shown: { name: "dana", permissions: ["owner"], ...{ token: TOKEN } }, kept: { token: TOKEN } }
          : undefined,
      handlers: {
        spaces: { get: note, post: note },
        read: { get: note },
        write: { post: note },
        fails: { get: fails },
      },
      own: {
        "/auth/login": ({ url }) => ({ to: `https://sign-in.example.org/${url!.slice(11)}`, cookies: ["state=s1"] }),
        "/auth/callback": fails,
      },
      ...more,
    });
}
const HERE = { host: "desk.example.org" };
const SIGNED_IN = { ...HERE, cookie: "desk=dana" };
const get = async (world: World, path: string, headers: Record<string, string>) => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  world.answer = await ask({ path, headers, app: desk(world) });
};

When("someone with the cookie asks the desk GET {string}", (world: World, path: string) => get(world, path, SIGNED_IN));
When("a stranger asks the desk GET {string}", (world: World, path: string) => get(world, path, HERE));
When("someone with the header {string} asks the desk GET {string}", (world: World, name: string, path: string) =>
  get(world, path, { ...HERE, [name]: "dana@example.org" }),
);
When("someone with the cookie asks the desk for everything it answers itself", async (world: World) => {
  world.answers = [];
  for (const path of [
    "/",
    "/spaces",
    "/api/me",
    "/api/none",
    "/api/fails",
    "/auth/login",
    "/auth/callback",
    "/healthz",
  ]) {
    await get(world, path, SIGNED_IN);
    world.answers.push(world.answer);
  }
});
When(
  "someone with the cookie sends {int} bytes to {string} with {word}, from {string} as {string}",
  async (world: World, bytes: number, path: string, method: string, origin: string, type: string) => {
    const headers = { ...SIGNED_IN, origin, "content-type": type };
    world.answer = await ask({ method, path, headers, body: `"${"a".repeat(bytes - 2)}"`, app: desk(world) });
  },
);
const start = (world: World, more: Partial<Serves<Kept>>) =>
  ask({ path: "/", app: desk(world, more) }).catch((e: Error) => void (world.refused = e.message));
When(
  "the desk starts with the area {string}, the address {string} and the handler {string}",
  (world: World, key: string, own: string, handler: string) =>
    start(world, { areas: [area(key)], own: { [own]: () => ({ to: "/" }) }, handlers: { [handler]: {} } }),
);
When("the desk starts with an area {string} whose action is at {string}", (world: World, key: string, path: string) =>
  start(world, { areas: [area(key, path)] }),
);

Then(/^it is '(.*)'$/, (world: World, body: string) => {
  expect(world.answer.body).toBe(body);
});
Then("none of the answers holds the token", (world: World) => {
  const all = world.answers!.map(({ headers, body }) => JSON.stringify(headers) + body);
  expect(all.filter((a) => a.includes("gho_"))).toEqual([]);
});
Then("the desk's handler was given nothing", (world: World) => {
  expect(world.given).toEqual([]);
});
Then("the desk's handler was given the change", (world: World) => {
  expect(world.given!.map((g) => typeof JSON.parse(g.body!))).toEqual(["string"]);
});
Then("the desk's handler was given {string} with the token", (world: World, rest: string) => {
  expect(world.given!.map((g) => [g.rest, g.body, g.person.kept.token])).toEqual([[rest, undefined, TOKEN]]);
});
