// What an area's own pages ask, passed on to its service: /api/<key>/… here is /console/<key>/…
// there, with the signed-in person's token or one traded for it (trade.ts). The service decides what
// the person may see and do.
import type { Area } from "@console/contract";
import type { IncomingMessage } from "node:http";
import type { Config } from "./config";
import { whole } from "./whole";

const TIMEOUT = 30_000; // a change opens a pull request before it answers
const MOST_ASKED = 16_384; // bytes, as the engine itself takes

export type Passed = { status: number; body: string };
export const refused = (status: number, why: string): Passed => ({ status, body: JSON.stringify({ refused: why }) });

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

/** The sign-in is a cookie, which a browser sends along whatever page asks: so what changes
 *  something must come from the console's own page, which the browser itself says in Origin. The
 *  engine leans on this: its /console/ paths take the token alone, and no token of a form. */
function fromHere({ headers: { origin = "", host } }: IncomingMessage): boolean {
  return URL.canParse(origin) && new URL(origin).host === host;
}

async function asked(req: IncomingMessage): Promise<string | undefined> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size <= MOST_ASKED) chunks.push(chunk); // the rest is read and dropped, so the answer arrives
  }
  return size > MOST_ASKED ? undefined : Buffer.concat(chunks).toString("utf8");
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
export async function pass(
  req: IncomingMessage,
  base: string,
  rest: string,
  token: string,
  most?: number,
): Promise<Passed> {
  const to = below(base, rest);
  if (!to) return refused(404, "There is no such page");
  const headers: Record<string, string> = { accept: "application/json", authorization: `Bearer ${token}` };
  let body: string | undefined;
  if (req.method === "POST") {
    if (!fromHere(req)) return refused(403, "This was not asked from the console's own page");
    if (!req.headers["content-type"]?.startsWith("application/json")) return refused(415, "Only JSON is taken");
    body = await asked(req);
    if (body === undefined) return refused(413, "That is too much text at once");
    headers["content-type"] = "application/json";
  } else if (req.method !== "GET") return refused(405, "Only GET and POST are taken");
  try {
    const signal = AbortSignal.timeout(TIMEOUT);
    const answer = await fetch(to, { method: req.method, headers, body, redirect: "error", signal });
    const text = await whole(answer, most);
    JSON.parse(text); // only JSON goes on to the page
    return { status: answer.status, body: text };
  } catch (e) {
    console.error(`console: ${req.method} ${new URL(base).pathname}: no sound answer (${(e as Error).message})`);
    const started = body === undefined ? "" : " What you asked for may have started: load the page again to see.";
    return refused(502, `The service did not answer as it should.${started}`);
  }
}
