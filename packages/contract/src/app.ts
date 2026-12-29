// The pages of an area that are drawn inside the console: what the area gives, and what it is given.
// It never reads the browser's address, calls a service or names a site itself.
import type { ReactNode } from "react";

/** The service said no, in its own words. */
export class Refused extends Error {
  /** What it said besides, a line each. */
  lines: string[];
  /** The status it answered with, when it answered: 404 for what it does not have. */
  status?: number;
  constructor(message: string, lines: string[] = [], status?: number) {
    super(message);
    this.lines = lines;
    this.status = status;
  }
}

/** The area's own service, as the signed-in person. Paths are below the area's, "" its root. A
 *  refusal, and an answer that never came, is thrown as `Refused`. */
export type Service = {
  get: <T>(path: string) => Promise<T>;
  post: <T>(path: string, body: unknown) => Promise<T>;
  /** The address of a page on the service's own site, for what the console does not show yet. */
  page: (path: string) => string;
};

export type AreaProps = {
  /** The page asked for, below the area's address: "" for /access, "ada" for /access/ada. */
  path: string;
  /** The address's query, without its "?". */
  query: string;
  /** Writes the query in the address in place, so that Back leaves the page. */
  onQuery: (query: string) => void;
  /** Opens another page of the console, as its links do. */
  onGo: (href: string) => void;
  /** What this page is called, for one that knows it only once it is read: its heading and the last
   *  of the breadcrumbs, in place of what `crumbs` said. */
  onName: (name: string) => void;
  service: Service;
  /** The service that starts jobs and keeps their runs, for what the area shows of them. */
  jobs: Service;
  /** The service that looks at what each service needs, its database's backup among it. */
  services: Service;
  /** How often to ask after something that moves, in milliseconds. */
  every: number;
};

/** The page's state as the address's query, and a change to it. */
export function changing(query: string, onQuery: (query: string) => void) {
  const now = new URLSearchParams(query);
  const update = (change: (q: URLSearchParams) => void) => {
    const next = new URLSearchParams(now);
    change(next);
    onQuery(next.toString());
  };
  return [now, update] as const;
}

export type AreaApp = {
  /** What a page below the area's address adds to the breadcrumbs; the last one is its heading, with
   *  its `about` small below that. */
  crumbs: (path: string) => { label: string; href?: string; about?: string }[];
  Page: (props: AreaProps) => ReactNode;
  /** The address where the area shows one piece of work, by its id, step by step. The landing page's
   *  work leads there; without it, to the service's own site. */
  work?: (id: string) => string;
};
