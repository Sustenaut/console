// The Danger zone: open an admin window (the default), or freeze account changes, one tab each. Both
// ask before they go on, and lead to the State tab, which shows each step.
import type { Refused } from "@console/contract";
import { refusal, RefusedCallout } from "@console/contract/fresh";
import { ActionForm, Callout, Tabs, type ActionField } from "@sustenaut/ui";
import { useState } from "react";
import type { Client } from "./client";
import type { Declared, Freezes, Terms } from "./types";

const USUAL = 15; // minutes

export function DangerZone({
  found: { declared, current },
  client,
  action,
  onAction,
  started,
}: {
  found: Freezes;
  client: Client;
  /** The open tab: "window" or "freeze" (the URL's `action`). */
  action: string;
  onAction: (id: string) => void;
  started: (now: Freezes) => void;
}) {
  const [problem, setProblem] = useState<Refused>();
  const windows = declared.filter((d) => d.window);
  const form = (offered: Declared[], none: string) => {
    const of = (repository: string) => offered.find((d) => d.repository === repository);
    const only = offered.length === 1 ? offered[0] : undefined;
    const most = (repository: string) => (of(repository) ?? only)?.max_minutes ?? USUAL;
    return {
      key: offered.map((d) => d.repository).join(), // its start values are read once
      start: { repository: only?.repository ?? "", minutes: Math.min(USUAL, most("")), reason: "" },
      blocked: current
        ? `${current.title} is on. End it first, or wait until it ends.`
        : offered.length
          ? undefined
          : none,
      fields:
        (help: { minutes: string; reason: string }) =>
        (now: Terms): ActionField<Terms>[] => [
          {
            name: "repository",
            kind: "choice",
            label: "Of",
            options: offered.map((d) => ({ value: d.repository, label: d.what })),
          },
          { name: "minutes", kind: "number", label: "Minutes", help: help.minutes, min: 1, max: most(now.repository) },
          {
            name: "reason",
            label: "Why",
            help: help.reason,
            check: (reason: string) => (reason.length > 200 ? "Keep it to 200 characters." : undefined),
          },
        ],
      what: (repository: string) => of(repository)?.what ?? repository,
    };
  };
  const onRefused = (e: unknown) => setProblem(refusal(e));
  const go = (ask: (terms: Terms) => Promise<Freezes>) => async (terms: Terms) => {
    setProblem(undefined);
    started(await ask(terms));
  };
  const reason = "One line, kept in the journal beside your address, so that the team knows what is going on.";
  const window = form(windows, "No state repository declares an admin tunnel.");
  const freeze = form(declared, "No state repository declares a freeze.");
  const open = (windows.length > 0 || !declared.length ? window : freeze).blocked;
  return (
    <>
      {open && <Callout tone="warning">{open}</Callout>}
      <RefusedCallout problem={problem} />
      <Tabs
        label="Danger zone actions"
        value={action}
        onChange={onAction}
        tabs={[
          {
            id: "window",
            label: "Open an admin window",
            content: (
              <ActionForm<Terms>
                key={window.key}
                title="Open an admin window"
                help="Opens the sign-in service's admin tunnel, so that you can work on it from a laptop. Access changes go on meanwhile."
                start={window.start}
                fields={window.fields({
                  minutes: "The engine closes the window after this long. You can close it sooner.",
                  reason,
                })}
                submit="Open the window"
                blocked={window.blocked}
                ask={({ repository, minutes, reason }) => ({
                  title: `Open an admin window of ${window.what(repository)}?`,
                  lines: [
                    `Its admin tunnel opens for ${minutes} ${minutes === 1 ? "minute" : "minutes"}, then the engine closes it.`,
                    `The journal says why: ${reason}`,
                  ],
                  confirm: "Open the window",
                })}
                onSubmit={go(client.window)}
                onRefused={onRefused}
              />
            ),
          },
          {
            id: "freeze",
            label: "Freeze account changes",
            content: (
              <ActionForm<Terms>
                key={freeze.key}
                title="Freeze account changes"
                help="Stops every change to accounts, clients and permissions while the sign-in service is updated. People can still sign in."
                start={freeze.start}
                fields={freeze.fields({
                  minutes:
                    "How long you think it takes. It is a reminder: the freeze stays until someone presses Unfreeze.",
                  reason,
                })}
                submit="Freeze"
                blocked={freeze.blocked}
                ask={({ repository, minutes }) => {
                  const d = declared.find((d) => d.repository === repository)!;
                  return {
                    title: `Freeze ${d.what}?`,
                    lines: [
                      "Access changes wait until it ends.",
                      `Its deploy workflow ${d.workflow} is off, and no run of ${d.unit} starts.`,
                      `It does not end by itself. After ${minutes} ${minutes === 1 ? "minute" : "minutes"}, ${d.what} turns red until someone presses Unfreeze.`,
                    ],
                    note: "Start no deploy of it from a laptop meanwhile: that would open the admin tunnel again.",
                    confirm: `Freeze ${d.what}`,
                  };
                }}
                onSubmit={go(client.freeze)}
                onRefused={onRefused}
              />
            ),
          },
        ]}
      />
    </>
  );
}
