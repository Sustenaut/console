// /repositories: every repository under its project with its grades and its nightly, found by name, or
// only those of a grade, or those that need or lack something.
import { changing, type AreaProps } from "@console/contract";
import { Reading, useFresh } from "@console/contract/fresh";
import { Callout, Field, FilterBar, Tag, inputClass } from "@sustenaut/ui";
import { useMemo } from "react";
import { GradeLine, NightlyLinks } from "./Standing";
import { LETTERS, clientOf, nameOf, on, pageOf, type Repository } from "./client";

/** What a person may look for. */
const SHOW: [string, string, (of: Repository) => boolean][] = [
  ["nightly-failed", "Those whose nightly failed", (r) => r.nightly?.state === "failed"],
  ["nightly-open", "Those with a nightly pull request open", (r) => !!r.nightly?.pulls.length],
  ["unprotected", "Those without protection", (r) => !r.settings.protect],
  ["not-updated", "Those the nightly doesn't update", (r) => !r.settings.govern],
  ["by-hand", "Those whose update a person merges", (r) => ["person", "held"].includes(r.merged_by)],
];
/** A quality grade, or any worse one. */
const QUALITY = LETTERS.slice(1).map((letter) => [letter, letter === "E" ? "E" : `${letter} or worse`]);

function Row({ of: r }: { of: Repository }) {
  return (
    <li className="relative flex flex-col gap-1 rounded-panel border border-rule bg-surface px-5 py-4 hover:outline-2 hover:outline-accent">
      <span className="flex flex-wrap items-baseline gap-x-3">
        {/* The whole row leads to the repository. */}
        <a className="font-bold text-ink after:absolute after:inset-0" href={pageOf(r.repository)}>
          {nameOf(r.repository)}
        </a>
        <span className="text-sm text-muted">{r.version}</span>
        {r.private && <Tag>Private</Tag>}
      </span>
      <span className="text-sm text-muted">{on(r)}</span>
      {r.grades && <GradeLine of={r.grades} />}
      <NightlyLinks of={r.nightly} />
    </li>
  );
}

/** By project, by name; those in none last. */
function grouped(repositories: Repository[]) {
  const groups = new Map<string, Repository[]>();
  for (const r of repositories) groups.set(r.settings.project, [...(groups.get(r.settings.project) ?? []), r]);
  return [...groups].sort(([a], [b]) => Number(!a) - Number(!b) || a.localeCompare(b));
}

export function RepositoryList({ service, query: text, onQuery }: AreaProps) {
  const client = useMemo(() => clientOf(service), [service]);
  const [query, update] = changing(text, onQuery);
  const all = useFresh(service, "all", client.all);
  const find = query.get("find") ?? "";
  const show = SHOW.find(([key]) => key === query.get("show"));
  const quality = QUALITY.find(([letter]) => letter === query.get("quality"))?.[0] ?? "";
  const set = (name: string, value: string) =>
    update((q) => {
      if (value) q.set(name, value);
      else q.delete(name);
    });
  return (
    <Reading of={all} what="the repositories">
      {(found) => {
        const wanted = find.trim().toLowerCase();
        const shown = found.repositories.filter(
          (r) =>
            [nameOf(r.repository), r.settings.project].some((it) => it.toLowerCase().includes(wanted)) &&
            (!show || show[2](r)) &&
            (!quality || (r.grades && r.grades.quality.letter >= quality)),
        );
        return (
          <>
            {found.problem && <Callout tone="warning">{found.problem}</Callout>}
            <FilterBar label="Filter the repositories">
              <Field label="Find a repository or project">
                <input
                  type="search"
                  className={inputClass}
                  value={find}
                  onChange={(e) => set("find", e.target.value)}
                />
              </Field>
              <Field label="Quality">
                <select className={inputClass} value={quality} onChange={(e) => set("quality", e.target.value)}>
                  <option value="">Any</option>
                  {QUALITY.map(([letter, label]) => (
                    <option key={letter} value={letter}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Show">
                <select className={inputClass} value={show?.[0] ?? ""} onChange={(e) => set("show", e.target.value)}>
                  <option value="">All</option>
                  {SHOW.map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
            </FilterBar>
            {shown.length === 0 && (
              <p className="m-0 text-muted">
                {found.repositories.length ? "No repository like that." : "The engine has read no repository yet."}
              </p>
            )}
            {grouped(shown).map(([project, those]) => {
              const title = project || "In no project";
              return (
                <section key={project} className="flex flex-col gap-3">
                  <h2 className="m-0 font-display text-lg font-extrabold">{title}</h2>
                  <ul aria-label={title} className="m-0 flex list-none flex-col gap-3 p-0">
                    {those.map((r) => (
                      <Row key={r.repository} of={r} />
                    ))}
                  </ul>
                </section>
              );
            })}
          </>
        );
      }}
    </Reading>
  );
}
