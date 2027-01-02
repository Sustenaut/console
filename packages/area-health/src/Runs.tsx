// "What it runs" on a service's page: the version its newest deploy put there, and whether it is held at
// an earlier one, as the deploys recorded on GitHub say (the engine's ran.py). Going back and deploying
// main again are jobs like the others, in "Bring it back".
import type { Service } from "@console/contract";
import { useFresh } from "@console/contract/fresh";
import { day, type useJobs } from "@console/jobs";
import { Callout, OutLink, Panel } from "@sustenaut/ui";
import { useEffect, useMemo } from "react";
import { runsOf, type Runs, type Version } from "./client";

const MINUTE = 60_000;
/** The jobs that change what is said here. */
const DEPLOYS = new Set(["repository.go-back", "repository.deploy-main", "repository.deploy-again"]);

const named = ({ commit, image }: Version) => `${commit.slice(0, 7)}${image ? ` (image ${image})` : ""}`;

function Said({ of: { commit, subject, image }, repository }: { of: Version; repository: string }) {
  return (
    <>
      <OutLink href={`https://github.com/${repository}/commit/${commit}`}>{commit.slice(0, 7)}</OutLink> {subject}
      {image && ` (image ${image})`}
    </>
  );
}

function Now({ of: { now, state, last, held, brings }, repository }: { of: Runs; repository: string }) {
  if (!now) return <p className="m-0">No deploy of it is recorded yet.</p>;
  return (
    <>
      {held && (
        <Callout
          tone="warning"
          details={[
            "Merges are not deployed until someone deploys main again.",
            brings && `Main has more than this version: ${brings}.`,
          ].filter(Boolean)}
        >
          {`It is held at an earlier version, ${named(held)}, since ${day(held.at)}.`}
        </Callout>
      )}
      {state === "done" ? (
        <p className="m-0">
          <Said of={now} repository={repository} />
          <span className="text-sm text-muted">{` deployed ${day(now.at)}`}</span>
        </p>
      ) : (
        <>
          {state === "running" ? (
            <p className="m-0">
              Being deployed since {day(now.at)}: <Said of={now} repository={repository} />
            </p>
          ) : (
            <Callout tone="danger">
              {`The deploy of ${named(now)} on ${day(now.at)} did not end well, so what runs is not known.`}
            </Callout>
          )}
          <p className="m-0">
            {last ? (
              <>
                The last version known to work: <Said of={last} repository={repository} />
              </>
            ) : (
              "There is no earlier version to go back to."
            )}
          </p>
        </>
      )}
    </>
  );
}

/** Nothing for a repository whose deploys can't go back, and until that is known. */
export function WhatRuns({
  repository,
  services,
  of,
}: {
  repository: string;
  /** The engine's own of what each service needs. */
  services: Service;
  of: ReturnType<typeof useJobs>;
}) {
  const client = useMemo(() => runsOf(services), [services]);
  const { it, problem, again } = useFresh(
    services,
    `runs ${repository}`,
    () => client(repository),
    () => MINUTE,
  );
  // A deploy that began or ended changes what is said here.
  const deploys = of.runs.it?.operations
    .filter(({ action, about }) => DEPLOYS.has(action) && about.includes(repository))
    .map(({ id, state }) => `${id} ${state}`)
    .join();
  useEffect(() => {
    if (deploys) again();
  }, [deploys, again]);

  if (!it?.runs && (it || !problem || problem.status === 404)) return null;
  return (
    <Panel title="What it runs">
      <div className="flex flex-col gap-3">
        {problem && (
          <p className="m-0 text-sm text-muted">
            {`${problem.status === 403 ? "Your role doesn't show this now." : "The engine doesn't answer now."} ${it ? "This is what the engine said last." : "So what it runs isn't known."}`}
          </p>
        )}
        {it?.runs && (
          <>
            <Now of={it.runs} repository={repository} />
            <OutLink href={`https://github.com/${repository}/deployments`}>See its deploys on GitHub</OutLink>
          </>
        )}
      </div>
    </Panel>
  );
}
