// A service with a token of its own (server/src/trade.ts): a stand-in sign-in service that trades the
// signed-in person's token for one of another scope, and a stand-in service that takes that one alone.
import { Given, Then, When } from "quickpickle";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, vi } from "vitest";
import { fromEnv, type Config } from "../../server/src/config";
import { names, service, serving, type Asked } from "./serving";

type World = {
  traded: Asked["traded"];
  signIn: Asked["signIn"];
  stops: (() => void)[];
  /** What the sign-in service was asked, and what it answers. */
  trades: Record<string, string>[];
  lasts: number;
  trade?: { status: number; body: string };
  noted: string[];
  statuses: number[];
  settings?: Config;
  refused?: string;
};

const OWN = "dana.access.token";
const TRADED = "dana.for-observability";

/** The sign-in service, up until the scenario ends: it trades for whoever asks. */
export async function signingIn(world: Pick<World, "stops">, answer: (asked: URLSearchParams) => World["trade"]) {
  const server = createServer(async (req, res) => {
    let said = "";
    for await (const part of req) said += part;
    const { status, body } =
      req.url === "/protocol/openid-connect/token" ? answer(new URLSearchParams(said))! : { status: 404, body: "{}" };
    res.writeHead(status).end(body);
  });
  await new Promise<void>((up) => server.listen(0, "127.0.0.1", up));
  world.stops.push(() => server.close());
  return { at: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, client: "console", secret: "its secret" };
}
export const token = (of: string, lasts = 300) => ({
  status: 200,
  body: JSON.stringify({ access_token: of, expires_in: lasts }),
});

Given("observability takes a token for {string} alone, as the settings say", async (world: World, scope: string) => {
  vi.spyOn(console, "error").mockImplementation(() => undefined); // the server's log says why
  Object.assign(world, { trades: [], lasts: 300 });
  const { at, asked, stop } = await service(() => ({ status: 200, body: "{}" }), TRADED);
  world.stops.push(stop);
  world.noted = asked;
  world.traded = { observability: { at, scope } };
  world.signIn = await signingIn(world, (it) => {
    world.trades.push(Object.fromEntries(it));
    return world.trade ?? token(TRADED, world.lasts);
  });
});
Given("a traded token lasts {int} seconds", (world: World, seconds: number) => {
  world.lasts = seconds;
});
Given(/^the sign-in service answers a trade with (\d+) and '(.*)'$/, (world: World, status: number, body: string) => {
  world.trade = { status: Number(status), body };
});

const asking = async (world: World, ask: (one: () => Promise<number>) => Promise<number[]>) => {
  world.statuses = await serving(world, (port) =>
    ask(async () => {
      const headers = { "x-forwarded-email": "dana@example.org", "x-forwarded-access-token": OWN };
      return (await fetch(`http://127.0.0.1:${port}/api/health`, { headers })).status;
    }),
  );
};
When("the console's page asks for health", (world: World) => asking(world, async (one) => [await one()]));
When("the console's page asks for health, and then again", (world: World) =>
  asking(world, async (one) => [await one(), await one()]),
);
When("the console's page asks for health twice at once", (world: World) =>
  asking(world, (one) => Promise.all([one(), one()])),
);
When(
  /^the server starts with CONSOLE_TRADED set to '(.*)', signing in at "(.*)" with the secret "(.*)"$/,
  (world: World, traded: string, at: string, secret: string) => {
    const env = { CONSOLE_SITES: '{"engine": "https://engine.example.org"}', CONSOLE_TRADED: traded };
    const its = { CONSOLE_SIGN_IN: at, CONSOLE_CLIENT_ID: "console", CONSOLE_CLIENT_SECRET: secret };
    try {
      world.settings = fromEnv({ ...env, ...its }, "public");
    } catch (e) {
      world.refused = (e as Error).message;
    }
  },
);

Then("the answers are {string}", (world: World, statuses: string) => {
  expect(world.statuses.map(String)).toEqual(names(statuses));
});
Then("{int} trades were made", (world: World, times: number) => {
  expect(world.trades).toHaveLength(times);
});
Then(
  "the sign-in service was asked to trade the person's token for the scope {string}, as the client {string}",
  (world: World, scope: string, client: string) => {
    expect(world.trades).toEqual([
      {
        grant_type: "urn:ietf:params:oauth:grant-type:token-exchange",
        subject_token: OWN,
        subject_token_type: "urn:ietf:params:oauth:token-type:access_token",
        client_id: client,
        client_secret: "its secret",
        scope,
      },
    ]);
  },
);
// It answers any other token with a 401.
Then("observability saw the traded token alone", (world: World) => {
  expect([world.statuses, world.noted]).toEqual([[200], ["GET /console/health"]]);
});
Then("observability was asked nothing", (world: World) => {
  expect(world.noted).toEqual([]);
});
Then(
  "it trades tokens at {string} for {string} with the scope {string}",
  (world: World, at: string, site: string, scope: string) => {
    expect(world.settings?.signIn).toEqual({ at, client: "console", secret: "s" });
    expect(world.settings?.traded).toEqual({ engine: { at: site, scope } });
  },
);
