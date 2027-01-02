// The console's HTTP server: node:http, no framework, and nothing kept. It serves the built page,
// says who is signed in, asks the services what runs, and passes on what an area's own pages ask of
// their service (pass.ts). oauth2-proxy stands in front and does the
// signing in; only its pods can reach this server (k8s/admin/network-policy.yaml), so X-Forwarded-* is the proxy's word.
import type { Area, Me } from "@console/contract";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join } from "node:path";
import type { Config } from "./config";
import { pass, refused, routes } from "./pass";
import { RETURN, returned } from "./returned";
import { SignedOut, trading } from "./trade";
import { running } from "./work";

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

/** The signed-in person, or undefined. The proxy may send one X-Forwarded-Groups line per role,
 *  or one line with them all: Node joins repeated lines with a comma, so both read the same. */
function person(req: IncomingMessage): Omit<Me, "sites"> | undefined {
  const header = (name: string) => String(req.headers[name] ?? "").trim();
  const email = header("x-forwarded-email");
  if (!email) return undefined;
  const permissions = header("x-forwarded-groups")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  return { email, permissions: [...new Set(permissions)].sort() };
}

export function createHandler({ sites, services, traded, signIn, publicDir }: Config, areas: Area[]) {
  const passed = routes(areas, { services, traded });
  const trade = signIn && trading(signIn);
  /** The token a service takes: the person's own, or one traded for it. */
  const tokenFor = async (token: string, scope?: string) => (scope ? trade!(token, scope) : token);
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

  return function handle(req: IncomingMessage, res: ServerResponse): void {
    const send = (status: number, type: string, body: string | Buffer, more: Record<string, string> = {}) => {
      res.writeHead(status, { ...HEADERS, "cache-control": "no-store", "content-type": type, ...more });
      res.end(req.method === "HEAD" ? undefined : body);
    };
    const text = (status: number, body: string, more?: Record<string, string>) =>
      send(status, "text/plain; charset=utf-8", body, more);

    const json = (status: number, body: string) => send(status, "application/json", body);
    const token = person(req) ? String(req.headers["x-forwarded-access-token"] ?? "") : "";

    const path = (req.url ?? "/").split("?", 1)[0];
    const key = /^\/api\/([a-z-]+)/.exec(path)?.[1] ?? "";
    const to = passed.get(key);
    if (to) {
      if (!token) return json(401, '{"problem":"not signed in"}\n');
      tokenFor(token, to.scope).then(
        (its) =>
          pass(req, to.base, req.url!.slice(`/api/${key}`.length), its, to.most).then(
            (a) => json(a.status, a.body),
            () => res.destroy(), // the browser went away before it had said what it asks
          ),
        (e: Error) => {
          if (e instanceof SignedOut) return json(401, '{"problem":"not signed in"}\n');
          console.error(`console: no ${to.scope} token (${e.message})`);
          const { status, body } = refused(502, "The sign-in service did not answer as it should.");
          json(status, body);
        },
      );
      return;
    }
    if (req.method !== "GET" && req.method !== "HEAD") return text(405, "method not allowed\n", { allow: "GET, HEAD" });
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
      const who = person(req);
      if (!who) return json(401, '{"problem":"not signed in"}\n');
      return json(200, JSON.stringify({ ...who, sites } satisfies Me));
    }
    if (path === "/api/operations") {
      if (!token) return json(401, '{"problem":"not signed in"}\n');
      void running(services, token).then((found) => json(200, JSON.stringify(found)));
      return;
    }
    if (path.startsWith("/api/")) return text(404, "not found\n");
    if (path === RETURN) return text(303, "", { location: returned(req.url!.slice(path.length)) });
    // Every other address is a page of the console: its script draws it, or says there is none.
    return send(200, "text/html; charset=utf-8", page);
  };
}
