// An area's own part of the server, asked at /api/<key>. The server knows who asks: the browser
// holds no token.
import { Refused, type Asks } from "./app";
import { begun } from "./words";

type Said = { refused?: string; detail?: string; lines?: string[] };

/** What the area `key` asks, in the app that is `called` this. */
export function asking(key: string, called: string): Asks {
  async function call<T>(path: string, init?: RequestInit): Promise<T> {
    const headers = { accept: "application/json", ...init?.headers };
    const answer = await fetch(`/api/${key}${path}`, { ...init, headers }).catch(() => {
      throw new Refused(`${begun(called)} can't be reached. Load the page again before you repeat anything.`);
    });
    if (answer.status === 401) throw new Refused("Your sign-in has ended. Load the page again to sign in.");
    const body = (await answer.json().catch(() => ({}))) as T & Said;
    if (!answer.ok)
      throw new Refused(body.refused ?? body.detail ?? `The answer was ${answer.status}`, body.lines, answer.status);
    return body;
  }
  return {
    get: (path) => call(path),
    post: (path, body) =>
      call(path, { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } }),
  };
}
