// "Its data" on a service's page: when the backup of its database was last restored and checked, and
// the job that tries it again. The engine does it by itself for a service that declares it (its drills.py).
import type { Service } from "@console/contract";
import { useFresh } from "@console/contract/fresh";
import { StartHere, day, local, runAt, type useJobs } from "@console/jobs";
import { Callout, Panel } from "@sustenaut/ui";
import { useEffect, useMemo } from "react";
import { backupsOf, type Backup, type Try } from "./client";
import { long } from "./words";

/** What a try that passed says of the backup. */
function passed({ at, seconds, until, backup }: Try, who = "The backup"): string {
  const took = seconds === null ? "" : ` in ${long(seconds)}`;
  const reach = until
    ? `, with everything until ${local(until)}`
    : backup
      ? `, as it was at ${local(backup)}: nothing was written after that`
      : "";
  return `${who} was restored and checked on ${day(at)}${took}${reach}.`;
}

function Last({ of: { last, passed: good } }: { of: Backup }) {
  if (!last) return <p className="m-0">Never tried from here.</p>;
  const before = good ? passed(good, "The last time it passed, it") : "None has passed yet.";
  if (last.state === "success") return <Callout tone="success">{passed(last)}</Callout>;
  if (last.state === "started")
    return (
      <>
        <p className="m-0">{`It is being tried since ${day(last.at)}.`}</p>
        <p className="m-0">{before}</p>
      </>
    );
  const failed = last.state === "failure";
  return (
    <>
      <Callout tone={failed ? "danger" : "warning"} details={[local(last.why)].filter(Boolean)}>
        {failed ? `The last try failed on ${day(last.at)}.` : `The last try could not run on ${day(last.at)}.`}
      </Callout>
      <p className="m-0">{before}</p>
    </>
  );
}

const often = ({ every_days: days, due }: Backup) => {
  if (!days) return "This service's backup isn't tried by itself.";
  const said = days === 1 ? "It is tried by itself every day." : `It is tried by itself every ${days} days.`;
  return due ? `${said} The next try is due.` : said;
};

/** Nothing for a repository without such a database, and until that is known. */
export function Data({
  repository,
  services,
  of,
  every,
  chosen,
  onChoose,
  onGo,
}: {
  repository: string;
  /** The engine's own of what each service needs. */
  services: Service;
  of: ReturnType<typeof useJobs>;
  every: number;
  chosen: string;
  onChoose: (id: string) => void;
  onGo: (to: string) => void;
}) {
  const client = useMemo(() => backupsOf(services), [services]);
  const { it, problem, again } = useFresh(services, `backups ${repository}`, () => client(repository));
  // A try that began or ended changes what is said here.
  const tries = of.runs.it?.operations
    .filter(({ action, about }) => action === "backup.drill" && about.includes(repository))
    .map(({ id, state }) => `${id} ${state}`)
    .join();
  useEffect(() => {
    if (tries) again();
  }, [tries, again]);

  if (!it) {
    if (!problem || problem.status === 404) return null; // still read, or the engine doesn't look at it
    return (
      <Panel title="Its data">
        <p className="m-0">
          {problem.status === 403
            ? "You can't see this service's backups with your role."
            : "The engine doesn't answer, so when the backup was last tried isn't known."}
        </p>
      </Panel>
    );
  }
  if (!it.length) return null;
  const offers = it.flatMap(({ backup: { job } }) => (job ? [job] : []));
  return (
    <Panel title="Its data">
      <div className="flex flex-col gap-4">
        {problem && (
          <p className="m-0 text-sm text-muted">
            {`${problem.status === 403 ? "Your role doesn't show this now." : "The engine doesn't answer now."} This is what the engine said last.`}
          </p>
        )}
        {it.map(({ unit, backup }) => (
          <div key={unit} className="flex flex-col gap-3">
            {it.length > 1 && <strong>{unit}</strong>}
            <Last of={backup} />
            <p className="m-0 text-sm text-muted">{often(backup)}</p>
          </div>
        ))}
        {offers.length > 0 && (
          <StartHere
            offers={[
              {
                id: offers[0].id,
                values: { unit: offers.map(({ values }) => values.unit) },
                title: "Try the backup now",
              },
            ]}
            of={of}
            every={every}
            chosen={chosen}
            onChoose={onChoose}
            onGo={onGo}
          />
        )}
        {it.map(
          ({ unit, backup: { last } }) =>
            last?.run && (
              <a key={unit} href={runAt(last.run)} className="text-link">
                {it.length > 1 ? `See the last try of ${unit}` : "See the last try"}
              </a>
            ),
        )}
      </div>
    </Panel>
  );
}
