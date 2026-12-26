// Access inside the console: the team at /access, one person at /access/SLUG.
import type { AreaApp, AreaProps } from "@console/contract";
import { runAt } from "@console/jobs";
import { emailOf } from "@sustenaut/ui";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { clientOf } from "./client";
import { PersonPage } from "./PersonPage";
import { EnginePage, said, SaidCallout, type Said } from "./shared";
import { TeamPage } from "./TeamPage";

/** What `ask` answers, once it has: a refusal in its place is shown as the engine said it. */
function Read<T>({ ask, children }: { ask: () => Promise<T>; children: (found: T) => ReactNode }) {
  const [found, setFound] = useState<{ it: T } | { problem: Said }>();
  useEffect(() => {
    let live = true;
    ask().then(
      (it) => live && setFound({ it }),
      (e) => live && setFound({ problem: said(e) }),
    );
    return () => {
      live = false;
    };
  }, []); // once: the console draws a page anew for each address
  if (!found) return <p className="m-0 text-muted">Reading this person's access…</p>;
  return "it" in found ? children(found.it) : <SaidCallout said={found.problem} />;
}

function Page({ path, query, onQuery, service, every }: AreaProps) {
  const client = useMemo(() => clientOf(service), [service]);
  const shared = { client, query, onQuery, every };
  return (
    <EnginePage.Provider value={service.page}>
      {path ? (
        <Read ask={() => client.person(path)}>{(person) => <PersonPage person={person} {...shared} />}</Read>
      ) : (
        <TeamPage service={service} {...shared} />
      )}
    </EnginePage.Provider>
  );
}

export const accessApp: AreaApp = {
  crumbs: (path) => (path ? [{ label: emailOf(path) ?? path }] : []),
  Page,
  work: runAt,
};
