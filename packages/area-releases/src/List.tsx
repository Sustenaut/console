// /releases: what goes in the next waves, and every package, those that wait first.
import { changing, type AreaProps } from "@console/contract";
import { Reading, useFresh } from "@console/contract/fresh";
import { OneRun, StartHere, going, runAt, useJobs } from "@console/jobs";
import { Callout, Field, FilterBar, Panel, inputClass } from "@sustenaut/ui";
import { useMemo } from "react";
import {
  besideCurrent,
  clientOf,
  count,
  goes,
  listed,
  moves,
  pageOf,
  whole,
  type Package,
  type Packages,
} from "./client";

function Row({ of: p, found }: { of: Package; found: Packages }) {
  return (
    <li className="relative flex flex-col gap-1 rounded-panel border border-rule bg-surface px-5 py-4 hover:outline-2 hover:outline-accent">
      <span className="flex flex-wrap items-baseline gap-x-3">
        {/* The whole row leads to the package. */}
        <a className="font-bold text-ink after:absolute after:inset-0" href={pageOf(p.name)}>
          {p.name}
        </a>
        <span className="text-sm text-muted">{p.version || "Not released yet"}</span>
      </span>
      {p.waits.length ? (
        <span className="text-sm">
          <strong>{count(p.waits.length)}</strong>. {goes(p, found)}.
        </span>
      ) : (
        <span className="text-sm text-muted">Nothing waits</span>
      )}
      {p.published
        .filter((it) => it.state === "failed")
        .map((it) => (
          <strong key={it.workflow} className="self-start rounded-control bg-warn-soft px-2 text-sm">
            Publishing {it.version} failed
          </strong>
        ))}
    </li>
  );
}

/** The packages of each wave to come, or of each tier of the next one. */
function Waves({ packages, tiers }: { packages: Package[]; tiers: boolean }) {
  const waves = new Map<number, string[]>();
  for (const { name, wave } of packages) if (wave !== null) waves.set(wave, [...(waves.get(wave) ?? []), name]);
  return (
    <ol aria-label="Waves to come" className="m-0 flex list-none flex-col gap-1 p-0">
      {[...waves]
        .sort(([a], [b]) => a - b)
        .map(([n, names]) => (
          <li key={n}>
            <strong>{tiers && n ? `Next wave, tier ${n}` : (["Current wave", "Next wave"][n] ?? `Wave ${n}`)}</strong>:{" "}
            {listed(names)}
          </li>
        ))}
    </ol>
  );
}

function Next({ found, children }: { found: Packages; children: React.ReactNode }) {
  const waiting = found.packages.filter((p) => p.waits.length);
  return (
    <Panel title="What goes next">
      <div className="flex flex-col gap-4">
        {found.packages.length > 0 && !found.problem && waiting.every((p) => p.by_hand) && (
          <p className="m-0">{waiting.length ? "What waits is released by hand." : "Every change is released."}</p>
        )}
        {waiting.some((p) => p.wave !== null) && (
          <>
            <Waves packages={waiting} tiers={whole(found)} />
            <p className="m-0 text-sm text-muted">
              This is a forecast. A wave looks again when it starts, and leaves out a package that is not ready, or
              whose release failed twice in the last day.
            </p>
          </>
        )}
        {children}
      </div>
    </Panel>
  );
}

export function PackageList({ service, jobs, every, query: text, onQuery, onGo }: AreaProps) {
  const client = useMemo(() => clientOf(service), [service]);
  const [query, update] = changing(text, onQuery);
  const all = useFresh(service, "all", client.all, (it) => (moves(it) ? every : undefined));
  const of = useJobs(jobs, every, all.again);
  const find = query.get("find") ?? "";
  const show = query.get("show") ?? "";
  const set = (name: string, value: string) =>
    update((q) => {
      if (value) q.set(name, value);
      else q.delete(name);
    });
  const now = of.runs.it?.operations.filter((r) => r.area === "releases" && going(r)) ?? [];
  return (
    <Reading of={all} what="the packages">
      {(read) => {
        const found = { ...read, packages: besideCurrent(read.packages, of.runs.it?.operations) };
        const shown = found.packages
          .filter((p) => p.name.toLowerCase().includes(find.trim().toLowerCase()) && (!show || p.waits.length))
          .sort((a, b) => (a.wave ?? 99) - (b.wave ?? 99) || b.waits.length - a.waits.length);
        // The open form of a job that waits for the same thing says it right there: once is enough.
        const open = of.jobs.it?.jobs.find((j) => found.jobs.includes(j.id) && j.id === query.get("job"));
        return (
          <>
            {found.problem && (
              <Callout tone="warning">
                {open?.blocked !== found.problem && `${found.problem} `}Until every package is read, nobody can say
                which wave takes what.
              </Callout>
            )}
            <Next found={found}>
              <StartHere
                offers={found.jobs.map((id) => ({ id, values: {} }))}
                of={of}
                every={every}
                chosen={query.get("job") ?? ""}
                onChoose={(id) => set("job", id)}
                onGo={onGo}
              />
            </Next>
            {now.map((run) => (
              <OneRun key={run.id} run={run} client={of.client} href={runAt(run.id)} answered={of.answered} />
            ))}
            <FilterBar label="Filter the packages">
              <Field label="Find a package">
                <input
                  type="search"
                  className={inputClass}
                  value={find}
                  onChange={(e) => set("find", e.target.value)}
                />
              </Field>
              <Field label="Show">
                <select className={inputClass} value={show} onChange={(e) => set("show", e.target.value)}>
                  <option value="">All</option>
                  <option value="waiting">Those with something to release</option>
                </select>
              </Field>
            </FilterBar>
            {shown.length === 0 ? (
              <p className="m-0 text-muted">
                {found.packages.length ? "No package like that." : "The engine has read no package yet."}
              </p>
            ) : (
              <ul aria-label="Packages" className="m-0 flex list-none flex-col gap-3 p-0">
                {shown.map((p) => (
                  <Row key={p.name} of={p} found={found} />
                ))}
              </ul>
            )}
          </>
        );
      }}
    </Reading>
  );
}
