// The State tab: the freeze or admin window that is on, with each step of the Job that opens or
// closes it and a Cancel while it starts, what holds the engine's deploys, and the ones that ended.
import { refusal, RefusedCallout } from "@console/contract/fresh";
import type { Refused } from "@console/contract";
import { Button, OperationStatus, Panel, PausedNotice, Tag } from "@sustenaut/ui";
import { useState } from "react";
import type { Client } from "./client";
import type { Freezes, Hold, Piece } from "./types";
import { clock, day } from "./words";

/** The end a person presses for, said as what it does. */
function endWords({ kind, state, what }: Piece): string {
  if (state === "failed") return kind === "window" ? "Close again" : "Unfreeze again";
  return kind === "window" ? "Close the admin window" : `Unfreeze ${what}`;
}

/** While it stands: until when, and what then happens. */
function Until({ piece: { kind, what, past, expected_end } }: { piece: Piece }) {
  return (
    <PausedNotice
      until={expected_end}
      say={(end) =>
        kind === "window"
          ? `The admin tunnel of ${what} is open until ${end}. The engine then closes it.`
          : past
            ? `${what} is still frozen, past its end at ${end}: unfreeze it.`
            : `${what} is frozen: accounts, clients and permissions can't change. Unfreeze it by ${end}; it does not end by itself.`
      }
    />
  );
}

const HELD_BY: Record<Hold["kind"], string> = {
  wave: "A release wave",
  release: "A release",
  run: "A run",
  freeze: "A freeze",
  window: "An admin window",
};

/** What a new version of the engine waits for, since its restart would break it. */
function Deploys({ holds }: { holds: Hold[] }) {
  return (
    <Panel
      eyebrow="Engine deploys"
      title={holds.length ? "Held until what is under way ends" : "Nothing holds a deploy of the engine"}
    >
      {holds.length > 0 && (
        <>
          <p className="m-0 max-w-prose text-sm text-muted">
            A restart of the engine would break these. Its deploy waits for them to end.
          </p>
          <ul aria-label="Deploys are held by" className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
            {holds.map(({ kind, id, state, since }) => (
              <li key={`${kind} ${id}`} className="flex flex-wrap items-center gap-2">
                <Tag>{state}</Tag>
                <span className="font-semibold">{HELD_BY[kind]}</span>
                <span className="text-sm text-muted">since {day(since)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

export function State({
  found: { current, ended, holds },
  client,
  answered,
}: {
  found: Freezes;
  client: Client;
  answered: (now: Freezes) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Refused>();
  const press = async (ask: (piece: Piece) => Promise<Freezes>, piece: Piece) => {
    setBusy(true);
    setProblem(undefined);
    try {
      answered(await ask(piece));
    } catch (e) {
      setProblem(refusal(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <RefusedCallout problem={problem} />
      {current ? (
        <>
          {current.end && current.state === "running" && <Until piece={current} />}
          <OperationStatus
            operation={{
              ...current,
              // The end is in the notice above, on the reader's own clock.
              step: current.end && current.state === "running" ? undefined : current.step,
              steps: current.steps.map((s) => ({ ...s, at: clock(s.at) })),
              detail: `By ${current.by}, ${day(current.since)}: ${current.reason}`,
              action: current.end ? (
                <Button variant="primary" disabled={busy} onClick={() => void press(client.end, current)}>
                  {endWords(current)}
                </Button>
              ) : (
                current.cancel && (
                  <Button disabled={busy} onClick={() => void press(client.cancel, current)}>
                    Cancel
                  </Button>
                )
              ),
            }}
          />
        </>
      ) : (
        <Panel eyebrow="Now" title="Nothing is frozen, and no admin window is open">
          <p className="m-0 text-sm text-muted">
            Start one in the{" "}
            <a className="text-link underline" href="/maintenance?tab=danger">
              Danger zone
            </a>
            .
          </p>
        </Panel>
      )}
      <Deploys holds={holds} />
      <Panel eyebrow="Before" title="Freezes and admin windows that ended">
        {ended.length === 0 ? (
          <p className="m-0 text-sm text-muted">None yet.</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {ended.map((c) => (
              <li key={c.id} className="flex flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-2">
                  <Tag tone={c.state === "failed" ? "danger" : c.state === "stopped" ? "neutral" : "success"}>
                    {c.step}
                  </Tag>
                  <span className="font-semibold">{c.title}</span>
                  <span className="text-sm text-muted">
                    {day(c.since)}, by {c.by}
                  </span>
                </span>
                <span className="text-sm">{c.reason}</span>
                {c.why && <span className="text-sm text-bad">{c.why}</span>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
