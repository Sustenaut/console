// The real server on a port of its own, over a folder built like dist/public.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import {
  createServer,
  request,
  type IncomingHttpHeaders,
  type IncomingMessage,
  type OutgoingHttpHeaders,
  type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { areas } from "../../app/src/areas";
import type { Config } from "../../server/src/config";
import { createHandler } from "../../server/src/server";
import type { SignIn } from "../../server/src/trade";

export const SITES = {
  convergence: "https://engine.example.org",
  release: "https://releases.example.org",
  observability: "https://signals.example.org",
  notebooks: "https://notebooks.example.org",
  estimate: "https://estimate.example.org",
};

export const names = (list: string) =>
  list
    .split(",")
    .map((n) => n.trim())
    .filter(Boolean);

export type Answer = { status: number; headers: IncomingHttpHeaders; body: string };
export type Asked = {
  method?: string;
  path: string;
  headers?: OutgoingHttpHeaders;
  body?: string;
  sites?: Record<string, string>;
  services?: Record<string, string>;
  traded?: Config["traded"];
  signIn?: SignIn;
  /** Another app than the console, over the folder it is given. */
  app?: (publicDir: string) => Handle;
};

type Handle = (req: IncomingMessage, res: ServerResponse) => void;
type At = Partial<Pick<Asked, "sites" | "services" | "traded" | "signIn" | "app">>;
const theConsole =
  ({ sites = {}, services = {}, traded = {}, signIn }: At) =>
  (publicDir: string) =>
    createHandler({ port: 0, sites, services, traded, signIn, publicDir }, areas);

/** The real server, up for as long as `use` takes: the console's, or another app's. */
export async function serving<T>(at: At, use: (port: number) => Promise<T>): Promise<T> {
  const publicDir = mkdtempSync(join(tmpdir(), "console-"));
  mkdirSync(join(publicDir, "fonts"));
  for (const file of ["index.html", "app.js", "notes.txt", "fonts/a.woff2"]) writeFileSync(join(publicDir, file), file);
  const server = createServer((at.app ?? theConsole(at))(publicDir));
  rmSync(publicDir, { recursive: true }); // read once, at start
  await new Promise<void>((up) => server.listen(0, "127.0.0.1", up));
  try {
    return await use((server.address() as AddressInfo).port);
  } finally {
    server.close();
  }
}

export const ask = ({ method = "GET", path, headers = {}, body: said, ...at }: Asked): Promise<Answer> =>
  serving(
    at,
    (port) =>
      new Promise<Answer>((done, failed) => {
        request({ host: "127.0.0.1", port, method, path, headers, agent: false }, (res) => {
          let body = "";
          res.on("data", (part) => (body += part));
          res.on("end", () => done({ status: res.statusCode!, headers: res.headers, body }));
        })
          .on("error", failed)
          .end(said);
      }),
  );

/** A service as the engine is: it answers one person's token alone, and notes what it is asked. */
export type Answers = (what: string, body: string) => { status: number; body: string };
export async function service(
  answer: Answers,
  token: string,
  wait: (what: string) => Promise<void> | undefined = () => undefined,
) {
  const asked: string[] = [];
  const server = createServer(async (req, res) => {
    let said = "";
    for await (const part of req) said += part;
    const [path, query] = req.url!.split(/(?=\?)/);
    const what = `${req.method} ${decodeURIComponent(path)}${query ?? ""}`; // a path is read decoded, as there
    asked.push(said ? `${what} ${said}` : what);
    const known = req.headers.authorization === `Bearer ${token}`;
    const { status, body } = known ? answer(what, said) : { status: 401, body: '{"refused":"bad-signature"}' };
    await wait(what);
    res.writeHead(status, { "content-type": "application/json", location: "https://elsewhere.example.org/" }).end(body);
  });
  await new Promise<void>((up) => server.listen(0, "127.0.0.1", up));
  const { port } = server.address() as AddressInfo;
  return { asked, at: `http://127.0.0.1:${port}`, stop: () => server.close() };
}
