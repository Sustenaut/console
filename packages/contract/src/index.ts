// What an area package tells the console about itself, and what the console works out from it for
// one person: the sidebar, the action search, the landing page's cards and each area's page all
// come from this one list, so none of them can disagree. Plain data and functions: no React, no
// network, no knowledge of any one area. An area whose pages are the console's own also has an app
// (app.ts).
import type { AreaIconName } from "@sustenaut/ui";

export * from "./app";

/** Where an action is done: a page on one of today's sites, or, with no `site`, a page of the
 *  console, e.g. "/access?tab=team". `site` is a name the instance gives an address
 *  (CONSOLE_SITES), so no package holds one. */
export type ActionPage = { site?: string; path: string };

export type Action = {
  /** Unique in the console and never reused: `<area>.<what>`, e.g. "jobs.window". */
  id: string;
  /** What the person wants to do, as they would say it: "Open an admin window". */
  title: string;
  /** What happens, in one sentence. */
  help: string;
  /** Other words a person may look for, e.g. "tunnel". */
  words?: string[];
  /** Any one of these permissions is enough; none listed means every team member. This only
   *  decides what is shown: the service that does the work checks the permission itself. */
  permissions: string[];
  /** Where it is done. */
  at: ActionPage;
};

export type Area = {
  /** Also its address: /<key>. */
  key: string;
  label: string;
  /** What is found there, in one sentence. */
  about: string;
  icon: AreaIconName;
  /** For an area whose pages are the console's own: the site that keeps its data and does its work.
   *  The console's server passes what they ask at /api/<key> on to that site's /console/<key>. */
  service?: string;
  /** The most bytes one answer of its service may hold, for an area that reads large files; a
   *  million when not said. */
  answers?: number;
  actions: Action[];
  /** Things there can need a person: what they are, and the action that shows them. */
  watch?: { what: string; action: string };
};

/** Who is signed in, and the instance's addresses: what GET /api/me answers. */
export type Me = { email: string; permissions: string[]; sites: Record<string, string> };

/** A piece of work at a service: what it is, how far it is, and where to act on it. Times are ISO
 *  8601, and "" where the service gave none. */
export type Work = {
  /** Stays the same from one read to the next. */
  id: string;
  title: string;
  /** The key of the area it belongs to. */
  area: string;
  state: "asked" | "waiting" | "running" | "done" | "failed" | "stopped";
  /** Where it is now, in words. */
  step: string;
  steps: { name: string; state: Work["state"]; at: string; said: string }[];
  by: string;
  reason: string;
  since: string;
  expectedEnd: string;
  endedAt: string;
  why: string;
  /** It failed, and can be tried again there. */
  again: boolean;
  href: string;
};

/** What GET /api/operations answers. `unread` names the services that did not answer: with one
 *  there, an empty list never means that nothing runs. */
export type Running = { work: Work[]; unread: string[] };

export type OfferedAction = Omit<Action, "at"> & {
  href: string;
  /** It is done in the console itself, so following it opens no other site. */
  inside: boolean;
  /** Why this person may not use it: shown beside it, and it goes nowhere. */
  blocked?: string;
};

export type OfferedArea = Omit<Area, "actions" | "watch"> & {
  href: string;
  actions: OfferedAction[];
  watch?: { what: string; action: OfferedAction };
};

const list = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;

function offer({ at, ...action }: Action, service: string | undefined, me: Me): OfferedAction[] {
  const name = at.site ?? service ?? "";
  const site = Object.hasOwn(me.sites, name) ? me.sites[name] : undefined;
  if (site === undefined) return []; // this instance has no such site
  const may = action.permissions.length === 0 || action.permissions.some((p) => me.permissions.includes(p));
  const inside = at.site === undefined;
  const href = inside ? at.path : new URL(at.path, site).href;
  return [{ ...action, href, inside, ...(may ? {} : { blocked: `Needs the role ${list(action.permissions)}` }) }];
}

/** The areas this person has something to do in, in the order given. An action whose site this
 *  instance does not have is left out; one they may not use stays, and says what it needs. */
export function offered(areas: Area[], me: Me): OfferedArea[] {
  return areas.flatMap(({ watch, ...area }) => {
    const actions = area.actions.flatMap((a) => offer(a, area.service, me));
    if (!actions.some((a) => !a.blocked)) return [];
    const shows = actions.find((a) => a.id === watch?.action && !a.blocked);
    return [{ ...area, href: `/${area.key}`, actions, ...(watch && shows && { watch: { ...watch, action: shows } }) }];
  });
}

/** What is wrong with a set of areas, in sentences; none when it is sound. */
export function problems(areas: Area[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const area of areas) {
    if (!/^[a-z][a-z-]*$/.test(area.key) || area.key === "api" || area.key === "assets")
      out.push(`"${area.key}" can't be an area's key: it is its address`);
    if (seen.has(area.key)) out.push(`Two areas have the key "${area.key}"`);
    seen.add(area.key);
    for (const action of area.actions) {
      if (!action.id.startsWith(`${area.key}.`)) out.push(`The action "${action.id}" must start with "${area.key}."`);
      if (seen.has(action.id)) out.push(`Two actions have the id "${action.id}"`);
      seen.add(action.id);
      if (action.at.site === undefined && !(area.service && new RegExp(`^/${area.key}(?![^/?])`).test(action.at.path)))
        out.push(
          `The action "${action.id}" is on no site, so it must be on a page of its own area, which needs a service`,
        );
    }
    if (area.watch && !area.actions.some((a) => a.id === area.watch!.action))
      out.push(`"${area.key}" watches "${area.watch.action}", which is no action of its own`);
  }
  return out;
}
