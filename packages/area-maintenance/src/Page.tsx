// /maintenance: the scheduled runs across the fleet, freezes and admin windows. Tabs: Help (the
// default), Fleet runs, State (the freeze or window that is on, what holds the engine's deploys, and
// the ones before it) and Danger zone (open a window, freeze). The open tab is the URL's query. The tabs are there at once: what
// they show is read meanwhile, and looked at again while something moves.
import { changing, type AreaProps } from "@console/contract";
import { Reading, useFresh } from "@console/contract/fresh";
import { Callout, Tabs, WarningIcon } from "@sustenaut/ui";
import { useMemo } from "react";
import { clientOf } from "./client";
import { DangerZone } from "./DangerZone";
import { FleetRuns, open } from "./FleetRuns";
import { Help } from "./Help";
import { State } from "./State";

export function MaintenancePage({ query: text, onQuery, service, every }: AreaProps) {
  const client = useMemo(() => clientOf(service), [service]);
  const [query, update] = changing(text, onQuery);
  const freezes = useFresh(service, "freezes", client.freezes, (it) =>
    it.current || it.holds.length ? every : undefined,
  );
  // The engine itself asks GitHub once a minute, so a run is looked at less often.
  const fleet = useFresh(service, "fleet", client.fleet, (it) =>
    it.runs.some((run) => run.rows.some(open)) ? every * 5 : undefined,
  );
  const show = (tab: string) =>
    update((q) => {
      q.delete("action");
      q.set("tab", tab);
    });
  return (
    <Tabs
      label="Maintenance"
      value={query.get("tab") ?? "help"}
      onChange={show}
      tabs={[
        { id: "help", label: "Help", content: <Help /> },
        {
          id: "runs",
          label: "Fleet runs",
          busy: fleet.busy,
          content: (
            <Reading of={fleet} what="the fleet runs">
              {(found) => (
                <>
                  {found.problem && <Callout tone="warning">{found.problem}</Callout>}
                  <FleetRuns runs={found.runs} client={client} answered={fleet.put} />
                </>
              )}
            </Reading>
          ),
        },
        {
          id: "state",
          label: "State",
          busy: freezes.busy,
          content: (
            <Reading of={freezes} what="the freezes and admin windows">
              {(found) => (
                <>
                  {found.problem && <Callout tone="warning">{found.problem}</Callout>}
                  <State found={found} client={client} answered={freezes.put} />
                </>
              )}
            </Reading>
          ),
        },
        {
          id: "danger",
          label: "Danger zone",
          icon: <WarningIcon />,
          busy: !freezes.it && freezes.busy,
          content: (
            <Reading of={freezes} what="what can be frozen">
              {(found) => (
                <DangerZone
                  found={found}
                  client={client}
                  action={query.get("action") ?? "window"}
                  onAction={(id) => update((q) => q.set("action", id))}
                  started={(now) => {
                    freezes.put(now);
                    show("state");
                  }}
                />
              )}
            </Reading>
          ),
        },
      ]}
    />
  );
}
