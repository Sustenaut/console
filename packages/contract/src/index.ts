// What an area package tells the console about itself, and what the console works out from it for
// one person: the sidebar, the action search, the landing page's cards and each area's page all
// come from this one list, so none of them can disagree. Plain data and functions: no React, no
// network, no knowledge of any one area.
import type { AreaIconName } from "@sustenaut/ui";

/** A page on one of today's sites. `site` is a name the instance gives an address
 *  (CONSOLE_SITES), so no package holds one. */
export type SitePage = { site: string; path: string };

export type Action = {
  /** Unique in the console and never reused: `<area>.<what>`, e.g. "maintenance.window". */
  id: string;
  /** What the person wants to do, as they would say it: "Open an admin window". */
  title: string;
  /** What happens, in one sentence. */
  help: string;
  /** Other words a person may look for, e.g. "tunnel". */
  words?: string[];
  /** The button's word: "Open", "Look". */
  verb: string;
  /** Any one of these permissions is enough; none listed means every team member. This only
   *  decides what is shown: the service that does the work checks the permission itself. */
  permissions: string[];
  /** Where it is done. */
  at: SitePage;
};

export type Area = {
  /** Also its address: /<key>. */
  key: string;
  label: string;
  /** What is found there, in one sentence. */
  about: string;
  icon: AreaIconName;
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

function offer({ at, ...action }: Action, me: Me): OfferedAction[] {
  const site = Object.hasOwn(me.sites, at.site) ? me.sites[at.site] : undefined;
  if (site === undefined) return []; // this instance has no such site
  const may = action.permissions.length === 0 || action.permissions.some((p) => me.permissions.includes(p));
  const href = new URL(at.path, site).href;
  return [{ ...action, href, ...(may ? {} : { blocked: `Needs the role ${list(action.permissions)}` }) }];
}

/** The areas this person has something to do in, in the order given. An action whose site this
 *  instance does not have is left out; one they may not use stays, and says what it needs. */
export function offered(areas: Area[], me: Me): OfferedArea[] {
  return areas.flatMap(({ watch, ...area }) => {
    const actions = area.actions.flatMap((a) => offer(a, me));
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
    }
    if (area.watch && !area.actions.some((a) => a.id === area.watch!.action))
      out.push(`"${area.key}" watches "${area.watch.action}", which is no action of its own`);
  }
  return out;
}
