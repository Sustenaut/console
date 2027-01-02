// What an area's own pages ask, passed on to its service: /api/<key>/… here is /console/<key>/…
// there, with the signed-in person's token or one traded for it (trade.ts). The service decides what
// the person may see and do.
import type { Area } from "@console/contract";
import { refused, signedOut, type Asked, type Handler, type Reply } from "@sustenaut/frame/server";
import type { Config } from "./config";
import { SignedOut, type Trade } from "./trade";
import { whole } from "./whole";

const TIMEOUT = 30_000; // a change opens a pull request before it answers

/** What the console's server keeps of a person: their own token, "" without one. */
export type Token = { token: string };

/** Where an area's paths begin at its service, and the scope of the token that one takes, when it is
 *  not the person's own. */
export type Route = { base: string; scope?: string; most?: number };

/** The areas that have a service here. */
export function routes(areas: Area[], { services, traded }: Pick<Config, "services" | "traded">): Map<string, Route> {
  return new Map(
    areas.flatMap(({ key, service, answers: most }): [string, Route][] => {
      if (!service) return [];
      if (Object.hasOwn(traded, service))
        return [[key, { base: `${traded[service].at}/console/${key}`, scope: traded[service].scope, most }]];
      return Object.hasOwn(services, service) ? [[key, { base: `${services[service]}/console/${key}`, most }]] : [];
    }),
  );
}

/** The address below `base` that `rest` (a path and query) names, or undefined when it names none.
 *  Written anew, name by name: "..", also when encoded, would lead out of the area, and the token
 *  goes nowhere else. */
function below(base: string, rest: string): string | undefined {
  const [path, query] = rest.split(/\?(.*)/s, 2);
  const [before, ...names] = path.split("/");
  if (before) return undefined; // another word than the area's key
  let read: string[];
  try {
    read = names.map(decodeURIComponent);
  } catch {
    return undefined;
  }
  if (read.some((name) => /^\.{0,2}$|[/\\]/.test(name))) return undefined;
  const asked = new URLSearchParams(query).toString();
  return [base, ...read.map(encodeURIComponent)].join("/") + (asked && `?${asked}`);
}

/** The answer of the service whose paths begin at `base` to `rest`, the path and query below it. */
async function pass(base: string, rest: string, token: string, body?: string, most?: number): Promise<Reply> {
  const to = below(base, rest);
  if (!to) return refused(404, "There is no such page");
  const method = body === undefined ? "GET" : "POST";
  const headers: Record<string, string> = { accept: "application/json", authorization: `Bearer ${token}` };
  if (body !== undefined) headers["content-type"] = "application/json";
  try {
    const signal = AbortSignal.timeout(TIMEOUT);
    const answer = await fetch(to, { method, headers, body, redirect: "error", signal });
    const text = await whole(answer, most);
    JSON.parse(text); // only JSON goes on to the page
    return { status: answer.status, body: text };
  } catch (e) {
    console.error(`console: ${method} ${new URL(base).pathname}: no sound answer (${(e as Error).message})`);
    const started = body === undefined ? "" : " What you asked for may have started: load the page again to see.";
    return refused(502, `The service did not answer as it should.${started}`);
  }
}

/** What the area at `route` asks, passed on. The frame has found it sound: the engine leans on
 *  that, as its /console/ paths take the token alone, and no token of a form. */
export function passing({ base, scope, most }: Route, trade?: Trade): Handler<Token> {
  const on = async ({ rest, person, body }: Asked<Token>): Promise<Reply> => {
    const { token } = person.kept;
    if (!token) return signedOut;
    let its = token;
    try {
      if (scope) its = await trade!(token, scope);
    } catch (e) {
      if (e instanceof SignedOut) return signedOut;
      console.error(`console: no ${scope} token (${(e as Error).message})`);
      return refused(502, "The sign-in service did not answer as it should.");
    }
    return pass(base, rest, its, body, most);
  };
  return { get: on, post: on };
}
