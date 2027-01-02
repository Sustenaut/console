import { Then, When, type DataTable } from "quickpickle";
import { expect } from "vitest";
import { fromEnv, type Config } from "../../server/src/config";
import { ask, names, type Answer, type Asked } from "./serving";

type World = { asked: Asked; answer: Answer; settings?: Config; refused?: string };

const send = async (world: World, asked: Asked) => {
  world.asked = asked;
  world.answer = await ask(asked);
};

When("a request for {string} comes", (world: World, path: string) => send(world, { path }));
When("a request for {string} comes with", (world: World, path: string, table: DataTable) => {
  const headers: Record<string, string[]> = {};
  for (const [name, value] of table.raw()) (headers[name] ??= []).push(value);
  return send(world, { path, headers });
});
When(/^a (GET|HEAD|POST) request for "([^"]*)" comes$/, (world: World, method: string, path: string) =>
  send(world, { method, path }),
);
When("the same request comes again with the answer's etag", (world: World) =>
  send(world, { ...world.asked, headers: { "if-none-match": world.answer.headers.etag } }),
);
When(
  /^the server starts with the site "engine" and CONSOLE_SERVICES set to '(.*)'$/,
  (world: World, services: string) => {
    try {
      world.settings = fromEnv(
        { CONSOLE_SITES: '{"engine": "https://engine.example.org"}', CONSOLE_SERVICES: services },
        "public",
      );
    } catch (e) {
      world.refused = (e as Error).message;
    }
  },
);
When(/^the server starts with CONSOLE_SITES set to '(.*)'$/, (world: World, sites: string) => {
  try {
    world.settings = fromEnv({ CONSOLE_SITES: sites }, "public");
  } catch (e) {
    world.refused = (e as Error).message;
  }
});

Then("the answer is {int}", (world: World, status: number) => {
  expect(world.answer.status).toBe(status);
});
Then("it says the person is {string} with {string}", (world: World, email: string, roles: string) => {
  expect(JSON.parse(world.answer.body)).toEqual({ name: email, permissions: names(roles), sites: {} });
});
Then("its {string} holds {string}", (world: World, header: string, text: string) => {
  expect(world.answer.headers[header]).toContain(text);
});
Then("it leads to {string}", (world: World, to: string) => {
  expect(world.answer.headers.location).toBe(to);
});
Then("it asks {string} what runs", (world: World, at: string) => {
  expect(world.settings?.services).toEqual({ engine: at });
});
Then("it stops, saying {string}", (world: World, why: string) => {
  expect(world.refused).toContain(why);
});
Then("it listens on {int} and knows {string} as {string}", (world: World, port: number, name: string, at: string) => {
  expect([world.settings?.port, world.settings?.sites[name]]).toEqual([port, at]);
});
