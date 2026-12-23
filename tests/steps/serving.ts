// The real server on a port of its own, over a folder built like dist/public.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, request, type IncomingHttpHeaders, type OutgoingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHandler } from "../../server/src/server";

export const SITES = {
  convergence: "https://engine.example.org",
  release: "https://releases.example.org",
  observability: "https://signals.example.org",
  notebooks: "https://notebooks.example.org",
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
  sites?: Record<string, string>;
};

export async function ask({ method = "GET", path, headers = {}, sites = {} }: Asked): Promise<Answer> {
  const publicDir = mkdtempSync(join(tmpdir(), "console-"));
  mkdirSync(join(publicDir, "fonts"));
  for (const file of ["index.html", "app.js", "notes.txt", "fonts/a.woff2"]) writeFileSync(join(publicDir, file), file);
  const server = createServer(createHandler({ port: 0, sites, publicDir }));
  rmSync(publicDir, { recursive: true }); // read once, at start
  await new Promise<void>((up) => server.listen(0, "127.0.0.1", up));
  try {
    return await new Promise<Answer>((done, failed) => {
      const { port } = server.address() as AddressInfo;
      request({ host: "127.0.0.1", port, method, path, headers, agent: false }, (res) => {
        let body = "";
        res.on("data", (part) => (body += part));
        res.on("end", () => done({ status: res.statusCode!, headers: res.headers, body }));
      })
        .on("error", failed)
        .end();
    });
  } finally {
    server.close();
  }
}
