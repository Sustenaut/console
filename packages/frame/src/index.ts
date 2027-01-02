// What an area package tells its app about itself, and what the frame works out from it for one
// person: the sidebar, the action search, the landing page's cards and each area's page all come
// from this one list, so none of them can disagree. Plain data and functions: no React, no network,
// no knowledge of any one area or app. An area whose pages are the app's own also has an app of its
// own (app.ts).
import type { AreaIconName } from "@sustenaut/ui";

export * from "./app";

/** Where an action is done: a page on another site, or, with no `site`, a page of the app, e.g.
 *  "/access?tab=team". `site` is a name the instance gives an address, so no package holds one. */
export type ActionPage = { site?: string; path: string };

export type Action = {
  /** Unique in the app and never reused: `<area>.<what>`, e.g. "jobs.window". */
  id: string;
  /** What the person wants to do, as they would say it: "Open an admin window". */
  title: string;
  /** What happens, in one sentence. */
  help: string;
  /** Other words a person may look for, e.g. "tunnel". */
  words?: string[];
  /** Any one of these permissions is enough; none listed means everyone signed in. This only
   *  decides what is shown: what does the work checks the permission itself. */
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
  actions: Action[];
  /** Things there can need a person: what they are, and the action that shows them. */
  watch?: { what: string; action: string };
  /** Addresses below its own that the app's server answers itself (`own` in server.ts), and that
   *  are no page of the area. Any other address of the server's keeps its name from every area. */
  served?: string[];
};

/** Who is signed in, and the instance's addresses: what GET /api/me answers, and all the browser is
 *  told. `name` is what they know themselves by: an email address, a GitHub name. */
export type Me = { name: string; permissions: string[]; sites: Record<string, string> };

export type OfferedAction = Omit<Action, "at"> & {
  href: string;
  /** It is done in the app itself, so following it opens no other site. */
  inside: boolean;
  /** Why this person may not use it: shown beside it, and it goes nowhere. */
  blocked?: string;
};

/** An area as one person sees it, with whatever else its app keeps on its areas. */
export type OfferedArea<A extends Area = Area> = Omit<A, "actions" | "watch"> & {
  href: string;
  actions: OfferedAction[];
  watch?: { what: string; action: OfferedAction };
};

const list = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;

function offer({ at, ...action }: Action, me: Me): OfferedAction[] {
  const inside = at.site === undefined;
  if (!inside && !Object.hasOwn(me.sites, at.site!)) return []; // this instance has no such site
  const may = action.permissions.length === 0 || action.permissions.some((p) => me.permissions.includes(p));
  const href = inside ? at.path : new URL(at.path, me.sites[at.site!]).href;
  return [{ ...action, href, inside, ...(may ? {} : { blocked: `Needs the role ${list(action.permissions)}` }) }];
}

/** The areas this person has something to do in, in the order given. An action whose site this
 *  instance does not have is left out; one they may not use stays, and says what it needs. */
export function offered<A extends Area>(areas: A[], me: Me): OfferedArea<A>[] {
  return areas.flatMap(({ watch, ...area }) => {
    const actions = area.actions.flatMap((a) => offer(a, me));
    if (!actions.some((a) => !a.blocked)) return [];
    const shows = actions.find((a) => a.id === watch?.action && !a.blocked);
    const seen = { href: `/${area.key}`, actions, ...(watch && shows && { watch: { ...watch, action: shows } }) };
    return [{ ...area, ...seen } as OfferedArea<A>];
  });
}

/** The first names in an address that the frame's own server answers. */
export const TAKEN = ["api", "assets", "healthz"];

/** What is wrong with a set of areas, in sentences; none when it is sound. `own` are the addresses
 *  the app's server answers itself. */
export function problems(areas: Area[], own: string[] = []): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const area of areas) {
    const below = new RegExp(`^/${area.key}(?![^/?])`);
    if (!/^[a-z][a-z-]*$/.test(area.key) || TAKEN.includes(area.key))
      out.push(`"${area.key}" can't be an area's key: it is its address`);
    for (const address of own)
      if (below.test(address) && !area.served?.includes(address))
        out.push(`"${area.key}" can't be an area's key: the server answers ${address} itself`);
    if (seen.has(area.key)) out.push(`Two areas have the key "${area.key}"`);
    seen.add(area.key);
    for (const action of area.actions) {
      if (!action.id.startsWith(`${area.key}.`)) out.push(`The action "${action.id}" must start with "${area.key}."`);
      if (seen.has(action.id)) out.push(`Two actions have the id "${action.id}"`);
      seen.add(action.id);
      if (action.at.site === undefined && !below.test(action.at.path))
        out.push(`The action "${action.id}" is on no site, so it must be on a page of its own area`);
    }
    if (area.watch && !area.actions.some((a) => a.id === area.watch!.action))
      out.push(`"${area.key}" watches "${area.watch.action}", which is no action of its own`);
  }
  return out;
}
