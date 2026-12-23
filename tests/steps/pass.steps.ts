// What an area's page asks of its service through the console's server: from the console's own page,
// unless a scenario says otherwise.
import { Given, Then, When } from "quickpickle";
import { connect } from "node:net";
import { expect, vi } from "vitest";
import { ask, service, serving, type Answer, type Asked } from "./serving";

type World = {
  answer: Answer;
  services: Record<string, string>;
  stops: (() => void)[];
  noted: string[];
};

const HOST = "console.example.org";
const SIGNED = { host: HOST, "x-forwarded-email": "dana@example.org", "x-forwarded-access-token": "a.b.c" };
const PAGE = { ...SIGNED, origin: `https://${HOST}`, "content-type": "application/json" };

const answering = async (world: World, status: number, body: string) => {
  const { at, asked, stop } = await service(() => ({ status, body }), "a.b.c");
  world.services = { convergence: at };
  world.noted = asked;
  world.stops.push(stop);
};
const send = async (world: World, asked: Asked) => {
  world.answer = await ask({ headers: PAGE, ...asked, services: world.services });
};

Given("a service that answers the signed-in person", (world: World) => answering(world, 200, "{}"));
Given(/^a service that answers (\d+) with '(.*)'$/, (world: World, status: number, body: string) => {
  vi.spyOn(console, "error").mockImplementation(() => undefined); // the server's log says why
  return answering(world, Number(status), body);
});

When(/^the console's page asks GET "([^"]*)"$/, (world: World, path: string) => send(world, { path }));
When(/^the console's page asks POST "([^"]*)" with '(.*)'$/, (world: World, path: string, body: string) =>
  send(world, { method: "POST", path, body }),
);
When(/^the console's page asks POST "([^"]*)" with (\d+) bytes$/, (world: World, path: string, bytes: number) =>
  send(world, { method: "POST", path, body: "x".repeat(Number(bytes)) }),
);
When(
  /^a (\w+) of "([^"]*)" comes from "([^"]*)" as "([^"]*)"$/,
  (world: World, method: string, path: string, origin: string, type: string) =>
    send(world, { method, path, headers: { ...SIGNED, "content-type": type, ...(origin && { origin }) } }),
);
When("a request for {string} comes to it with no token", (world: World, path: string) =>
  send(world, { path, headers: { "x-forwarded-email": "dana@example.org" } }),
);
When("a browser starts a change and goes away", (world: World) =>
  serving({ services: world.services }, async (port) => {
    const socket = connect(port, "127.0.0.1");
    const head = Object.entries({ ...PAGE, "content-length": "10" }).map(([name, value]) => `${name}: ${value}`);
    socket.write(["POST /api/access/changes HTTP/1.1", ...head, "", "{"].join("\r\n"));
    await new Promise((sent) => setTimeout(sent, 50));
    socket.destroy();
    await new Promise((seen) => setTimeout(seen, 50));
    world.answer = { status: (await fetch(`http://127.0.0.1:${port}/healthz`)).status, headers: {}, body: "" };
  }),
);

Then("the server still answers", (world: World) => {
  expect(world.answer.status).toBe(200);
  expect(world.noted).toEqual([]);
});
Then("the service was asked nothing", (world: World) => {
  expect(world.noted).toEqual([]);
});
Then(/^the service was asked (?:"([^"]*)"|'(.*)')$/, (world: World, plain?: string, quoted?: string) => {
  expect(world.noted.at(-1)).toBe(plain ?? quoted);
});
