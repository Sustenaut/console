// /access: the team's access. Tabs: Team (the default: who is in which set, as dots, filtered and
// paged by the engine), State (the converger's last check and the change in flight) and Danger zone
// (invite a person, make or edit a set, each its own tab: for a controller or access-proposer). Each
// tab's content is drawn only while it is open; the tabs and the filters are the URL's query.
import { useEffect, useState } from "react";
import {
  ActionForm,
  Callout,
  DotMatrix,
  Field,
  FilterBar,
  FilterMenu,
  Pager,
  Panel,
  Tabs,
  Tag,
  WarningIcon,
  slugOf,
  type Tone,
} from "@sustenaut/ui";
import { changing, ChangeLine, FrozenBanner, frozenSaid, Out, said, SaidCallout, type Said } from "./shared";
import type { AccessClient, AccessView, Asked, ChangeView, PeoplePage } from "./types";

const TONES: Record<string, Tone> = { ready: "success", missing: "danger", drift: "danger", blocked: "danger" };

export function TeamPage({
  view,
  client,
  query: text,
  onQuery,
  every,
}: {
  view: AccessView;
  client: AccessClient;
  query: string;
  onQuery: (query: string) => void;
  /** How often the change in flight is asked after, in ms. */
  every: number;
}) {
  const [query, update] = changing(text, onQuery);
  const [holder, setHolder] = useState<ChangeView | null>(view.holder ?? null);
  const mayEdit = Boolean(view.viewer?.may_propose) && !view.problem;
  const tab = query.get("tab") ?? "team";
  const shut = tab === "danger" && !mayEdit && !view.problem;
  // A link to the Danger zone opened without edit rights shows Team: the URL says so too.
  useEffect(() => {
    if (shut)
      update((q) => {
        q.delete("tab");
        q.delete("action");
      });
  }, [shut]); // eslint-disable-line react-hooks/exhaustive-deps
  if (view.problem)
    return (
      <div className="flex flex-col gap-6">
        <Callout tone="warning">{view.problem}</Callout>
      </div>
    );
  return (
    <div className="flex flex-col gap-6">
      <FrozenBanner frozen={view.frozen} />
      <Tabs
        label="Team access"
        value={tab === "danger" && !mayEdit ? "team" : tab}
        onChange={(id) =>
          update((q) => {
            q.delete("action");
            q.set("tab", id);
          })
        }
        tabs={[
          { id: "team", label: "Team", content: <Team query={query} update={update} client={client} /> },
          {
            id: "state",
            label: "State",
            content: <State view={view} holder={holder} setHolder={setHolder} client={client} every={every} />,
          },
          {
            id: "danger",
            label: "Danger zone",
            icon: <WarningIcon />,
            disabled: !mayEdit,
            tip: mayEdit ? undefined : `${view.viewer?.why || "This needs edit rights"}.`,
            content: (
              <DangerZone
                view={view}
                holder={holder}
                client={client}
                action={query.get("action") ?? "invite"}
                onAction={(id) => update((q) => (id === "invite" ? q.delete("action") : q.set("action", id)))}
                started={(change) => {
                  setHolder(change);
                  update((q) => {
                    q.delete("action");
                    q.set("tab", "state");
                  });
                }}
              />
            ),
          },
        ]}
      />
    </div>
  );
}

/** The Team tab: the filters, the dots, the pages. Each filter change asks the engine again. */
function Team({
  query,
  update,
  client,
}: {
  query: URLSearchParams;
  update: (change: (q: URLSearchParams) => void) => void;
  client: AccessClient;
}) {
  const [found, setFound] = useState<PeoplePage | null>(null);
  const [problem, setProblem] = useState<Said | null>(null);
  const asked = new URLSearchParams();
  for (const key of ["name", "domain", "page"]) if (query.get(key)) asked.set(key, query.get(key)!);
  for (const s of query.getAll("set")) asked.append("set", s);
  const text = asked.toString();
  useEffect(() => {
    let live = true;
    client
      .people(text)
      .then((page) => {
        if (live) {
          setFound(page);
          setProblem(null);
        }
      })
      .catch((e) => live && setProblem(said(e)));
    return () => {
      live = false;
    };
  }, [text, client]);
  const filter = (key: string, value: string) =>
    update((q) => {
      q.delete("page");
      if (value) q.set(key, value);
      else q.delete(key);
    });
  const chosen = query.getAll("set");
  const toggle = (s: string) =>
    update((q) => {
      q.delete("page");
      q.delete("set");
      for (const c of chosen.includes(s) ? chosen.filter((c) => c !== s) : [...chosen, s]) q.append("set", c);
    });
  return (
    <div className="flex flex-col gap-4">
      <FilterBar label="Filter people" testId="team-filters">
        <Field label="Name">
          <input
            value={query.get("name") ?? ""}
            onChange={(e) => filter("name", e.target.value)}
            placeholder="Part of the name"
          />
        </Field>
        <Field label="Domain">
          <select value={query.get("domain") ?? ""} onChange={(e) => filter("domain", e.target.value)}>
            <option value="">Any domain</option>
            {(found?.domains ?? []).map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </Field>
        <FilterMenu
          label="Sets"
          legend="People in every set chosen"
          options={found?.sets ?? []}
          chosen={chosen}
          onToggle={toggle}
        />
      </FilterBar>
      <SaidCallout said={problem} />
      {found && (
        <>
          <DotMatrix
            caption="People and the permission sets they are in"
            columns={found.sets.map((s) => ({
              key: s,
              header: s,
              title: `${s}${found.holds[s]?.length ? `: ${found.holds[s].join(", ")}` : ""}`,
            }))}
            rows={found.people.map((p) => ({
              key: p.address,
              name: p.address,
              href: `/access/${p.slug || slugOf(p.address)}`,
              dots: p.sets,
              // A controller has every set's permissions without being in the sets: rings, not dots.
              rings: p.controller ? found.sets : [],
              tags: (
                <>
                  {p.controller && <Tag tone="success">controller</Tag>}
                  {p.switched_off && <Tag tone="danger">switched off</Tag>}
                </>
              ),
            }))}
            ringLabel={(s) => `has ${s} as a controller`}
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="flex flex-wrap items-center gap-4 text-sm text-muted">
              <span>{found.total} people</span>
              <span aria-hidden="true" className="flex items-center gap-1.5">
                <span className="inline-block size-2.5 rounded-full bg-primary" /> in the set
              </span>
              <span aria-hidden="true" className="flex items-center gap-1.5">
                <span className="inline-block size-2.5 rounded-full border-2 border-primary" /> has it as a controller
              </span>
            </span>
            <Pager
              page={found.page}
              pages={found.pages}
              onPage={(n) => update((q) => (n > 1 ? q.set("page", String(n)) : q.delete("page")))}
            />
          </div>
        </>
      )}
    </div>
  );
}

/** The State tab: the converger's last check, and the change in flight. */
function State({
  view,
  holder,
  setHolder,
  client,
  every,
}: {
  view: AccessView;
  holder: ChangeView | null;
  setHolder: (change: ChangeView | null) => void;
  client: AccessClient;
  every: number;
}) {
  const check = view.check;
  const viewer = view.viewer ?? {};
  return (
    <div className="flex flex-col gap-4">
      <Panel eyebrow="In flight" title={holder ? "A change is in flight" : "No change is in flight"}>
        {holder ? (
          <ChangeLine
            change={holder}
            client={client}
            every={every}
            mayCancel={Boolean(viewer.may_remove) || viewer.address === holder.by}
            onEnd={(ended) => setHolder(ended)}
          />
        ) : (
          <p className="m-0 text-sm text-muted">
            Saving a change opens one pull request, which the engine merges and applies.
          </p>
        )}
      </Panel>
      {check && (
        <Panel eyebrow="The access converger's last check" title={check.summary || "No summary"}>
          <p className="m-0 flex flex-wrap items-center gap-2 text-sm text-muted">
            <Tag tone={TONES[check.state] ?? "warning"}>{check.state}</Tag>
            {check.checked_at && <span>checked {check.checked_at}</span>}
            {view.repository && <Out href={`/services/${view.repository}`}>Runs of {view.repository}</Out>}
          </p>
          {check.lines.length > 0 && (
            <ul className="mt-3 mb-0 flex flex-col gap-1 pl-5 text-sm">
              {check.lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          )}
        </Panel>
      )}
      {Object.keys(view.removals ?? {}).length > 0 && (
        <Panel eyebrow="Removed" title="People removed, and their latest Put back">
          <ul className="m-0 flex flex-col gap-1 pl-5 text-sm">
            {Object.entries(view.removals ?? {}).map(([address, r]) => (
              <li key={address}>
                <a className="text-link underline" href={`/access/${slugOf(address)}`}>
                  {address}
                </a>
                :{" "}
                {r.run ? (
                  <Out href={r.run}>{r.kind === "restore" ? `put back (${r.state})` : `removed (${r.state})`}</Out>
                ) : r.kind === "restore" ? (
                  `put back (${r.state})`
                ) : (
                  `removed (${r.state})`
                )}
                {r.deleted_on ? `, deleted on ${r.deleted_on} unless put back` : ""}
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {view.declared_problem && <Callout tone="warning">{view.declared_problem}</Callout>}
      {view.commit && (
        <p className="m-0 text-sm text-muted">
          Read from {view.repository} at commit{" "}
          <Out href={`https://github.com/${view.repository}/commit/${view.commit}`}>
            <code>{view.commit.slice(0, 12)}</code>
          </Out>
        </p>
      )}
    </div>
  );
}

/** What a confirmed change does next, under the list of what it changes. */
const NOTE =
  "Confirming approves it: the engine opens one pull request, merges it once its checks pass, and applies it.";
const confirm = "Confirm and apply";

/** The Danger zone: invite a person (the default), make a set, edit a set, one tab each. Each asks
 *  before it goes on; the confirmation is the approval, and starts the change. */
function DangerZone({
  view,
  holder,
  client,
  action,
  onAction,
  started,
}: {
  view: AccessView;
  holder: ChangeView | null;
  client: AccessClient;
  /** The open tab: "invite", "new-set" or "edit-set" (the URL's `action`). */
  action: string;
  onAction: (id: string) => void;
  started: (change: ChangeView) => void;
}) {
  const sets = view.sets ?? [];
  const permissions = view.permissions ?? [];
  const [problem, setProblem] = useState<Said | null>(null);
  const blocked = view.frozen
    ? frozenSaid(view.frozen)
    : holder && !holder.ended
      ? `A change is in flight (${holder.by}'s): wait for it to end.`
      : undefined;
  const change = async (kind: string, subject: string, asked: Asked[]) => {
    setProblem(null);
    started(await client.change({ kind, subject, asked, blob: view.blob ?? "" }));
  };
  const shared = { blocked, onRefused: (e: unknown) => setProblem(said(e)) };
  const edits = (v: { set: string; description: string; permission: string }): Asked[] => [
    ...(v.description ? [{ change: "describe" as const, set: v.set, description: v.description }] : []),
    ...(v.permission ? [{ change: "grant" as const, set: v.set, permission: v.permission }] : []),
  ];
  return (
    <div className="flex flex-col gap-4">
      {blocked && !view.frozen && <Callout tone="warning">{blocked}</Callout>}
      <SaidCallout said={problem} />
      <Tabs
        label="Danger zone actions"
        value={action}
        onChange={onAction}
        tabs={[
          {
            id: "invite",
            label: "Invite a person",
            content: (
              <ActionForm
                {...shared}
                title="Invite a person"
                help="Give someone an account and put them in sets. They get an email to set up sign-in."
                start={{ address: "", sets: [] as string[] }}
                fields={[
                  {
                    name: "address",
                    kind: "email",
                    label: "Email address",
                    help: "Where the invitation goes, and the name they sign in with. Kept in lower case.",
                  },
                  { name: "sets", kind: "choices", label: "Their sets (at least one)", options: sets },
                ]}
                submit="Invite"
                ask={({ address, sets }) => ({
                  title: `Invite ${address.toLowerCase()}?`,
                  lines: [`${address.toLowerCase()} gets an account and an invitation, in ${sets.join(", ")}.`],
                  note: NOTE,
                  confirm,
                })}
                onSubmit={({ address, sets }) =>
                  change("invite", address.toLowerCase(), [
                    { change: "add-person", address: address.toLowerCase(), sets },
                  ])
                }
              />
            ),
          },
          {
            id: "new-set",
            label: "New set",
            content: (
              <ActionForm
                {...shared}
                title="New set"
                help="Make a permission set: a named group of permissions that people can then be put in."
                start={{ set: "", description: "", permission: permissions[0] ?? "" }}
                fields={[
                  {
                    name: "set",
                    label: "Name",
                    help: "Short, lower case, with dashes, like docs-reviewers. It cannot be renamed later.",
                  },
                  {
                    name: "description",
                    label: "What it is for",
                    help: "One line people read when choosing sets, like Reviews documents before they are published.",
                  },
                  {
                    name: "permission",
                    kind: "choice",
                    label: "Its first permission",
                    help: "A set holds at least one permission. Add more later under Edit a set.",
                    options: permissions,
                  },
                ]}
                submit="Make the set"
                ask={(v) => ({
                  title: `Make the set ${v.set}?`,
                  lines: [`The set ${v.set}, "${v.description}", holding ${v.permission}.`],
                  note: NOTE,
                  confirm,
                })}
                onSubmit={(v) => change("set", v.set, edits(v))}
              />
            ),
          },
          {
            id: "edit-set",
            label: "Edit a set",
            content: (
              <ActionForm
                {...shared}
                title="Edit a set"
                help="Change what a set is for, or give it one more permission. Everyone in the set gets the new permission."
                start={{ set: sets[0] ?? "", description: "", permission: "" }}
                fields={({ set }) => [
                  {
                    name: "set",
                    kind: "choice",
                    label: "Set",
                    help: "The set to change. Its people keep their place in it.",
                    options: sets,
                  },
                  {
                    name: "description",
                    label: "New description",
                    help: "Leave empty to keep the description shown.",
                    placeholder: view.described?.[set],
                    optional: true,
                  },
                  {
                    name: "permission",
                    kind: "choice",
                    label: "Add a permission",
                    help: "Only permissions the set does not hold yet are offered. Taking a permission away is not done here.",
                    options: permissions.filter((p) => !(view.holds?.[set] ?? []).some((h) => p.endsWith(`/${h}`))),
                    none: "None",
                    optional: true,
                  },
                ]}
                check={(v) => (edits(v).length ? undefined : "Give a new description, a permission to add, or both.")}
                submit="Change the set"
                ask={(v) => ({
                  title: `Change the set ${v.set}?`,
                  lines: [
                    ...(v.description ? [`Its description becomes "${v.description}".`] : []),
                    ...(v.permission ? [`It holds ${v.permission} too.`] : []),
                  ],
                  note: NOTE,
                  confirm,
                })}
                onSubmit={(v) => change("set", v.set, edits(v))}
              />
            ),
          },
        ]}
      />
    </div>
  );
}
