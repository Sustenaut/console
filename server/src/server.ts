// The console's HTTP server: the frame's (@sustenaut/frame), with what is the console's own. It asks
// the services what runs, and passes on what an area's own pages ask of their service (pass.ts).
// oauth2-proxy stands in front and does the signing in; only its pods can reach this server
// (k8s/admin/network-policy.yaml), so X-Forwarded-* is the proxy's word.
import type { Area } from "@console/contract";
import { createHandler as serve, signedOut, type Handler, type Person } from "@sustenaut/frame/server";
import type { IncomingMessage } from "node:http";
import type { Config } from "./config";
import { passing, routes, type Token } from "./pass";
import { RETURN, returned } from "./returned";
import { trading } from "./trade";
import { running } from "./work";

/** The signed-in person, or undefined. The proxy may send one X-Forwarded-Groups line per role,
 *  or one line with them all: Node joins repeated lines with a comma, so both read the same. */
function person(req: IncomingMessage): Person<Token> | undefined {
  const header = (name: string) => String(req.headers[name] ?? "").trim();
  const name = header("x-forwarded-email");
  if (!name) return undefined;
  const permissions = header("x-forwarded-groups")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  return {
    shown: { name, permissions: [...new Set(permissions)].sort((a, b) => a.localeCompare(b)) },
    kept: { token: header("x-forwarded-access-token") },
  };
}

export function createHandler({ sites, services, traded, signIn, publicDir }: Config, areas: Area[]) {
  const trade = signIn && trading(signIn);
  const operations: Handler<Token> = {
    get: async ({ person: { kept } }) =>
      kept.token ? { status: 200, body: JSON.stringify(await running(services, kept.token)) } : signedOut,
  };
  const passed = [...routes(areas, { services, traded })].map(([key, route]) => [key, passing(route, trade)]);
  return serve<Token>({
    called: "the console",
    publicDir,
    areas,
    sites,
    who: person,
    handlers: { ...Object.fromEntries(passed), operations },
    own: { [RETURN]: (req) => ({ to: returned(req.url!.slice(RETURN.length)) }) },
  });
}
