// One run: what it is at, the plan it waits on, each step, and what a person may do with it now.
import type { Refused } from "@console/contract";
import { refusal, RefusedCallout } from "@console/contract/fresh";
import { Button, ConfirmByName, ConfirmDialog, OperationStatus, OutLink, PausedNotice } from "@sustenaut/ui";
import { useState } from "react";
import type { Client } from "./client";
import { PlanOf } from "./PlanOf";
import type { Can, Run } from "./types";
import { about, clock, heldByGitHub, local, onGitHub, stepSaid } from "./words";

/** What ends or turns down something is the second button, never the first. */
const SECOND = new Set(["cancel", "decline", "stop", "withdraw"]);

export function OneRun({
  run,
  client,
  href,
  answered,
}: {
  run: Run;
  client: Client;
  /** Its own page, for a run shown among others. */
  href?: string;
  /** What a button answered: the run as it is now, or the new one it began. */
  answered: (now: Run) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Refused>();
  const [asked, setAsked] = useState<Can>();
  const press = async (can: Can) => {
    setBusy(true);
    setProblem(undefined);
    try {
      answered(await client.ask(run, can.do, can.send));
    } catch (e) {
      setProblem(refusal(e));
    } finally {
      setBusy(false);
      setAsked(undefined);
    }
  };
  const waits = run.state === "waiting";
  const tiers = new Set(run.steps.map((s) => s.tier)).size;
  const typed = run.can.filter((c) => c.question?.type);
  return (
    <>
      <RefusedCallout problem={problem} />
      {run.note && run.expected_end && (
        <PausedNotice until={run.expected_end} say={(end) => `${run.note} Expected end: ${end}.`} />
      )}
      <OperationStatus
        operation={{
          ...run,
          href,
          step: local(run.step),
          why: local(run.why),
          // Before it is approved, the plan says what the steps would.
          steps: waits && run.plan ? [] : run.steps.map((s) => ({ ...s, at: clock(s.at), said: stepSaid(s, tiers) })),
          detail: about(run),
          // The plan stands between what the run is and the buttons that decide on it.
          action: (
            <div className={waits && run.plan ? "flex w-full flex-col gap-4" : undefined}>
              {waits && run.plan && <PlanOf plan={run.plan} />}
              <span className="flex flex-wrap items-center gap-3">
                {onGitHub(run) && (
                  <OutLink href={run.journal}>{heldByGitHub(run) ? "Approve on GitHub" : "See it on GitHub"}</OutLink>
                )}
                {run.can
                  .filter((c) => !typed.includes(c))
                  .map((c) => (
                    <Button
                      key={c.do}
                      variant={SECOND.has(c.do) ? undefined : "primary"}
                      disabled={busy}
                      onClick={() => (c.question ? setAsked(c) : void press(c))}
                    >
                      {c.title}
                    </Button>
                  ))}
              </span>
            </div>
          ),
        }}
      />
      {typed.map((c) => (
        <ConfirmByName
          key={c.title}
          name={c.question!.type}
          summary={c.title}
          warning={c.question!.lines.join(" ")}
          prompt={`Type ${c.question!.type} to go on`}
          action={c.question!.confirm}
          onConfirm={() => void press(c)}
        />
      ))}
      <ConfirmDialog
        open={asked !== undefined}
        title={asked?.question?.title}
        confirm={asked?.question?.confirm ?? ""}
        busy={busy}
        onConfirm={() => void press(asked!)}
        onCancel={() => setAsked(undefined)}
      >
        {asked?.question?.lines.map((line) => (
          <p key={line} className="m-0">
            {line}
          </p>
        ))}
      </ConfirmDialog>
    </>
  );
}
