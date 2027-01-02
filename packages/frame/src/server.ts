// The server under every app: node:http, no framework, and nothing kept. It serves the built page,
// says who is signed in, and gives what an area's pages ask to the app's handlers. What keeps a
// person safe is done here and can't be switched off by an app: the page's rules, who may change
// something and from where, and that the browser is told no more of a person than `Me`.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join } from "node:path";
import { problems, TAKEN, type Area, type Me } from "./index";

const HEADERS = {
  "content-security-policy":
    "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "same-origin",
  "cross-origin-opener-policy": "same-origin",
  "strict-transport-security": "max-age=31536000",
};

const TYPES: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

const MOST_ASKED = 16_384; // bytes

/** The signed-in person: what the browser may be told, and what only the app's handlers are. */
export type Person<Kept> = {
  shown: Omit<Me, "sites">;
  /** What the handlers need to act as this person, a token among it. In no answer of the frame's. */
  kept: Kept;
};

/** What a page asks, once the frame has found it sound: `person` is signed in, and a change came
 *  from the app's own page. */
export type Asked<Kept> = {
  /** The path and query below /api/<name>, as they were sent. */
  rest: string;
  person: Person<Kept>;
  /** What a change says, which said it is JSON. */
  body?: string;
};

/** `body` is JSON. */
export type Reply = { status: number; body: string };
type Answers<Kept> = (asked: Asked<Kept>) => Reply | Promise<Reply>;
/** What is asked below /api/<name>: read with `get`, changed with `post`. Another method, and the
 *  one a handler does not have, is refused. */
export type Handler<Kept> = { get?: Answers<Kept>; post?: Answers<Kept> };

/** An address of the app's own, which leads on to another and draws nothing. */
export type Leads = (req: IncomingMessage) => Led | Promise<Led>;
export type Led = { to: string; cookies?: string[] };

export type Serves<Kept> = {
  /** What the app is called within a sentence: "the console". */
  called: string;
  /** Where the built page, script, style and fonts are. */
  publicDir: string;
  areas: Area[];
  /** The addresses the browser is told, by the names the areas use for them. */
  sites: Record<string, string>;
  /** Who asks, or undefined for nobody. Every app says for itself whose word it takes: a header is
   *  only as good as what stands in front of the server. */
  who: (req: IncomingMessage) => Person<Kept> | undefined | Promise<Person<Kept> | undefined>;
  /** By the name below /api/, an area's key for what its pages ask. */
  handlers: Record<string, Handler<Kept>>;
  /** By their whole path. They are answered before any page, so no area may have their names. */
  own?: Record<string, Leads>;
};

export const refused = (status: number, why: string): Reply => ({ status, body: JSON.stringify({ refused: why }) });
/** For a handler, when what it was given no longer signs the person in. */
export const signedOut: Reply = { status: 401, body: '{"problem":"not signed in"}\n' };

/** The sign-in is a cookie, which a browser sends along whatever page asks: so what changes
 *  something must come from the app's own page, which the browser itself says in Origin. */
function fromHere({ headers: { origin = "", host } }: IncomingMessage): boolean {
  return URL.canParse(origin) && new URL(origin).host === host;
}

async function read(req: IncomingMessage): Promise<string | undefined> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size <= MOST_ASKED) chunks.push(chunk); // the rest is read and dropped, so the answer arrives
  }
  return size > MOST_ASKED ? undefined : Buffer.concat(chunks).toString("utf8");
}

/** What is wrong with what the app serves. It stops the server, so it is a failed rollout. */
function wrong<Kept>({ areas, handlers, own = {} }: Serves<Kept>): string[] {
  return [
    ...problems(areas, Object.keys(own)),
    ...Object.keys(own)
      .filter((path) => TAKEN.includes(path.split("/")[1]) || !/^(\/[a-z-]+)+$/.test(path))
      .map((path) => `The server can't answer ${path} for the app`),
    ...(Object.hasOwn(handlers, "me") ? ["/api/me is the frame's own"] : []),
  ];
}

export function createHandler<Kept>(app: Serves<Kept>) {
  const { called, publicDir, sites, who, handlers, own = {} } = app;
  const found = wrong(app);
  if (found.length) throw new Error(`${called}: ${found.join("; ")}`);
  // Read once at start: a request can then only name a file that was there, never a path.
  const page = readFileSync(join(publicDir, "index.html"));
  const assets = new Map<string, { body: Buffer; etag: string }>(
    readdirSync(publicDir, { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile() && TYPES[extname(f.name)])
      .map((f) => join(f.parentPath, f.name))
      .map((path) => {
        const body = readFileSync(path);
        const etag = `"${createHash("sha256").update(body).digest("base64url")}"`;
        return [`/assets/${path.slice(publicDir.length + 1)}`, { body, etag }];
      }),
  );

  /** What the handler `name` answers, asked as it should be. */
  async function answer(req: IncomingMessage, name: string): Promise<Reply> {
    const person = await who(req);
    if (!person) return signedOut;
    const { get, post } = handlers[name];
    const rest = req.url!.slice(`/api/${name}`.length);
    if (req.method === "GET" && get) return get({ rest, person });
    if (req.method !== "POST" || !post)
      return refused(405, `Only ${get && post ? "GET and POST are" : `${get ? "GET" : "POST"} is`} taken`);
    if (!fromHere(req)) return refused(403, `This was not asked from ${called}'s own page`);
    if (!/^application\/json *(;|$)/i.test(req.headers["content-type"] ?? ""))
      return refused(415, "Only JSON is taken");
    const body = await read(req);
    return body === undefined ? refused(413, "That is too much text at once") : post({ rest, person, body });
  }

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const send = (
      status: number,
      type: string,
      body: string | Buffer,
      more: Record<string, string | string[]> = {},
    ) => {
      res.writeHead(status, { ...HEADERS, "cache-control": "no-store", "content-type": type, ...more });
      res.end(req.method === "HEAD" ? undefined : body);
    };
    const text = (status: number, body: string, more?: Record<string, string | string[]>) =>
      send(status, "text/plain; charset=utf-8", body, more);
    const json = ({ status, body }: Reply) => send(status, "application/json", body);

    const path = (req.url ?? "/").split("?", 1)[0];
    const name = /^\/api\/([^/]+)/.exec(path)?.[1] ?? "";
    if (Object.hasOwn(handlers, name)) return json(await answer(req, name));
    if (req.method !== "GET" && req.method !== "HEAD") return text(405, "method not allowed\n", { allow: "GET, HEAD" });
    if (Object.hasOwn(own, path)) {
      const { to, cookies = [] } = await own[path](req);
      return text(303, "", { location: to, ...(cookies.length && { "set-cookie": cookies }) });
    }
    if (path === "/healthz") return text(200, "ok\n");
    if (path.startsWith("/assets/")) {
      const asset = assets.get(path);
      if (!asset) return text(404, "not found\n");
      // Asked for again on each load, and sent again only once a deploy changed it.
      const kept = { "cache-control": "no-cache", etag: asset.etag };
      if (req.headers["if-none-match"] === asset.etag) return send(304, TYPES[extname(path)], "", kept);
      return send(200, TYPES[extname(path)], asset.body, kept);
    }
    if (path === "/api/me") {
      const person = await who(req);
      if (!person) return json(signedOut);
      // Field by field: whatever else an app puts there stays here.
      const { name, permissions } = person.shown;
      return json({ status: 200, body: JSON.stringify({ name, permissions, sites } satisfies Me) });
    }
    if (path.startsWith("/api/")) return text(404, "not found\n");
    // Every other address is a page of the app: its script draws it, or says there is none.
    return send(200, "text/html; charset=utf-8", page);
  }

  return (req: IncomingMessage, res: ServerResponse): void => {
    handle(req, res).catch((e: Error) => {
      if (req.destroyed && !req.complete) return void res.destroy(); // the browser went away before it had said what it asks
      console.error(`${called}: ${req.method} ${(req.url ?? "").split("?", 1)[0]}: ${e.message}`);
      if (res.headersSent) return void res.destroy();
      res.writeHead(500, { ...HEADERS, "cache-control": "no-store", "content-type": "application/json" });
      res.end(refused(500, "Something went wrong here, so this was not answered").body);
    });
  };
}
