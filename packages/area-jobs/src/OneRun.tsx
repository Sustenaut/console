// One run: what it is at, each step, and what a person may do with it now.
import type { Refused } from "@console/contract";
import { refusal, RefusedCallout } from "@console/contract/fresh";
import { Button, OperationStatus, OutLink, PausedNotice } from "@sustenaut/ui";
import { useState } from "react";
import type { Client } from "./client";
import type { Run } from "./types";
import { about, clock, local } from "./words";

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
  const press = async (what: string) => {
    setBusy(true);
    setProblem(undefined);
    try {
      answered(await client.ask(run, what));
    } catch (e) {
      setProblem(refusal(e));
    } finally {
      setBusy(false);
    }
  };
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
          steps: run.steps.map((s) => ({ ...s, at: clock(s.at), said: s.said && local(s.said) })),
          detail: about(run),
          action: (
            <span className="flex flex-wrap items-center gap-3">
              {run.journal.startsWith("https://github.com/") && (
                <OutLink href={run.journal}>
                  {run.state === "waiting" ? "Approve on GitHub" : "See it on GitHub"}
                </OutLink>
              )}
              {run.can.map((c) => (
                <Button
                  key={c.do}
                  variant={c.do === "cancel" ? undefined : "primary"}
                  disabled={busy}
                  onClick={() => void press(c.do)}
                >
                  {c.title}
                </Button>
              ))}
            </span>
          ),
        }}
      />
    </>
  );
}
