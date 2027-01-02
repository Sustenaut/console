// What an area package tells the console about itself: what the frame asks of every area
// (@sustenaut/frame), and what the console's own areas have besides, as another service does their
// work: that service, its jobs, and what runs there. Areas import this package, and never the frame.
import * as frame from "@sustenaut/frame";

export { changing, Refused } from "@sustenaut/frame";
export type { Action, ActionPage, Me, OfferedAction } from "@sustenaut/frame";

export type Area = frame.Area & {
  /** For an area whose pages are the console's own: the site that keeps its data and does its work.
   *  The console's server passes what they ask at /api/<key> on to that site's /console/<key>. */
  service?: string;
  /** The most bytes one answer of its service may hold, for an area that reads large files; a
   *  million when not said. */
  answers?: number;
};
export type OfferedArea = frame.OfferedArea<Area>;

/** The area's own service, asked through the console's server, which adds the signed-in person's
 *  token. */
export type Service = frame.Asks & {
  /** The address of a page on the service's own site, for what the console does not show yet. */
  page: (path: string) => string;
};

/** What the console gives an area's pages, besides what the frame does. */
export type Given = {
  service: Service;
  /** The service that starts jobs and keeps their runs, for what the area shows of them. */
  jobs: Service;
  /** The service that looks at what each service needs, its database's backup among it. */
  services: Service;
  /** How often to ask after something that moves, in milliseconds. */
  every: number;
};
export type AreaProps = frame.PageProps & Given;
export type AreaApp = frame.Pages<Given> & {
  /** The address where the area shows one piece of work, by its id, step by step. The landing page's
   *  work leads there; without it, to the service's own site. */
  work?: (id: string) => string;
};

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

const inside = ({ at }: frame.Action) => at.site === undefined;

/** The areas as this instance has them: without the site that does an area's work, nothing can be
 *  done on its pages here. */
export function here(areas: Area[], { sites }: Pick<frame.Me, "sites">): Area[] {
  const has = ({ service }: Area) => service !== undefined && Object.hasOwn(sites, service);
  return areas.map((area) => (has(area) ? area : { ...area, actions: area.actions.filter((a) => !inside(a)) }));
}

/** The areas this person has something to do in, in the order given. */
export const offered = (areas: Area[], me: frame.Me): OfferedArea[] => frame.offered(here(areas, me), me);

/** What is wrong with a set of areas, in sentences; none when it is sound. */
export const problems = (areas: Area[], own?: string[]): string[] => [
  ...frame.problems(areas, own),
  ...areas
    .filter(({ service, actions }) => service === undefined && actions.some(inside))
    .map(({ key }) => `"${key}" has pages of its own in the console, so it needs a service`),
];
