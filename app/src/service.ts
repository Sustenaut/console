// An area's own service, asked through the console's server (/api/<key>), which adds the signed-in
// person's token: the browser never holds it.
import { Refused, type Service } from "@console/contract";

type Said = { refused?: string; detail?: string; lines?: string[] };

async function call<T>(at: string, init?: RequestInit): Promise<T> {
  const answer = await fetch(at, { ...init, headers: { accept: "application/json", ...init?.headers } }).catch(() => {
    throw new Refused("The console can't be reached. Load the page again before you repeat anything.");
  });
  if (answer.status === 401) throw new Refused("Your sign-in has ended. Load the page again to sign in.");
  const body = (await answer.json().catch(() => ({}))) as T & Said;
  if (!answer.ok)
    throw new Refused(body.refused ?? body.detail ?? `The answer was ${answer.status}`, body.lines, answer.status);
  return body;
}

/** The service of the area `key`, whose own site is at `site`. */
export function serviceOf(key: string, site: string): Service {
  return {
    get: (path) => call(`/api/${key}${path}`),
    post: (path, body) =>
      call(`/api/${key}${path}`, {
        method: "POST",
        body: JSON.stringify(body),
        headers: { "content-type": "application/json" },
      }),
    page: (path) => {
      const to = new URL(path, site);
      return to.origin === new URL(site).origin ? to.href : site;
    },
  };
}
