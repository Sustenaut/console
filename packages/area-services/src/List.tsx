// /services: every service with its needs counted, found by name, or only those that want something.
import { changing, type AreaProps } from "@console/contract";
import { Reading, useFresh } from "@console/contract/fresh";
import { day } from "@console/jobs";
import { Callout, Field, FilterBar, inputClass } from "@sustenaut/ui";
import { useMemo } from "react";
import { clientOf, pageOf, type Listed } from "./client";
import { Counted, wanting } from "./Needs";

const wants = (s: Listed) => Boolean(s.failure) || s.units.some((u) => wanting(u.counts));

function Row({ service: s }: { service: Listed }) {
  const name = s.repository.split("/")[1];
  return (
    <li className="relative flex flex-col gap-2 rounded-panel border border-rule bg-surface px-5 py-4 hover:outline-2 hover:outline-accent">
      {/* The whole row leads to the service. */}
      <a className="font-bold text-ink after:absolute after:inset-0" href={pageOf(s.repository)}>
        {s.repository}
      </a>
      {s.units.map((u) => (
        <span key={u.unit} className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {(s.units.length > 1 || u.unit !== name) && <span className="text-sm font-semibold">{u.unit}</span>}
          {u.at ? <Counted counts={u.counts} /> : <span className="text-sm text-muted">Not looked at yet</span>}
          {u.at && <span className="text-sm text-muted">{day(u.at)}</span>}
        </span>
      ))}
      {s.failure && <span className="text-sm break-words text-bad">The latest look failed: {s.failure}</span>}
    </li>
  );
}

export function ServiceList({ service, query: text, onQuery }: AreaProps) {
  const client = useMemo(() => clientOf(service), [service]);
  const [query, update] = changing(text, onQuery);
  const all = useFresh(service, "all", client.all);
  const find = query.get("find") ?? "";
  const show = query.get("show") ?? "";
  const set = (name: string, value: string) =>
    update((q) => {
      if (value) q.set(name, value);
      else q.delete(name);
    });
  return (
    <Reading of={all} what="the services">
      {(found) => {
        const shown = found.services
          .filter((s) => s.repository.toLowerCase().includes(find.trim().toLowerCase()) && (!show || wants(s)))
          .sort((a, b) => Number(wants(b)) - Number(wants(a)) || a.repository.localeCompare(b.repository));
        return (
          <>
            {found.problem && <Callout tone="warning">{found.problem}</Callout>}
            <FilterBar label="Filter the services">
              <Field label="Find a service">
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
                  <option value="wanting">Those that want something</option>
                </select>
              </Field>
            </FilterBar>
            {shown.length === 0 ? (
              <p className="m-0 text-muted">
                {!found.services.length
                  ? "The engine has listed no service yet."
                  : show && !find
                    ? "No service wants anything."
                    : "No service like that."}
              </p>
            ) : (
              <ul aria-label="Services" className="m-0 flex list-none flex-col gap-3 p-0">
                {shown.map((s) => (
                  <Row key={s.repository} service={s} />
                ))}
              </ul>
            )}
          </>
        );
      }}
    </Reading>
  );
}
