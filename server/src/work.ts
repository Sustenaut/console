// What runs at each service that says so, asked for the person looking: their own access token goes
// to the service, which checks it and answers with what they may see. Nothing is kept.
import type { Running, Work } from "@console/contract";
import { whole } from "./whole";

const STATES = new Set<unknown>(["asked", "waiting", "running", "done", "failed", "stopped"]);
const TIMEOUT = 4000;

type Said = Record<string, unknown>;
const text = (value: unknown) => (typeof value === "string" ? value : "");
const state = (value: unknown): Work["state"] => {
  if (!STATES.has(value)) throw new Error("not a state");
  return value as Work["state"];
};

const GITHUB_RUN = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/actions\/runs\/\d+$/;

/** One operation as the service at `from` wrote it (`operations/1`). Its links are paths on that
 *  service, or a run's page on GitHub: one that leads anywhere else is not followed. */
function read(o: Said, from: string): Work {
  const id = text(o.id);
  const title = text(o.title);
  if (!id || !title) throw new Error("no id or title");
  const to = new URL(text(o.journal), from);
  return {
    id,
    title,
    area: text(o.area),
    state: state(o.state),
    step: text(o.step),
    steps: (o.steps as Said[]).map((s) => ({
      name: text(s.name),
      state: state(s.state),
      at: text(s.at),
      said: text(s.said),
    })),
    by: text(o.by),
    reason: text(o.reason),
    since: text(o.since),
    expectedEnd: text(o.expected_end),
    endedAt: text(o.ended_at),
    why: text(o.why),
    again: o.state === "failed" && Array.isArray(o.can) && o.can.length > 0,
    href: to.origin === from || GITHUB_RUN.test(to.href) ? to.href : from,
  };
}

async function ask(from: string, token: string): Promise<Work[]> {
  const answer = await fetch(`${from}/console/operations`, {
    headers: { accept: "application/json", authorization: `Bearer ${token}` },
    redirect: "error", // the token goes to this address and no other
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (answer.status === 403) return []; // the service knows the person, and shows them nothing
  if (!answer.ok) throw new Error(`answered ${answer.status}`);
  const body = JSON.parse(await whole(answer)) as Said;
  if (body.format !== "operations/1") throw new Error("not operations/1");
  return (body.operations as Said[]).map((o) => read(o, from));
}

/** Everything the services say, and the names of those that did not answer as they should. */
export async function running(services: Record<string, string>, token: string): Promise<Running> {
  const names = Object.keys(services);
  const answers = await Promise.allSettled(names.map((name) => ask(services[name], token)));
  answers.forEach((a, i) => {
    if (a.status === "rejected") console.error(`console: ${names[i]}: what runs was not read (${a.reason.message})`);
  });
  return {
    work: answers.flatMap((a) => (a.status === "fulfilled" ? a.value : [])),
    unread: names.filter((_, i) => answers[i].status === "rejected"),
  };
}
