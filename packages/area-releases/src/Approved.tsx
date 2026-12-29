// /releases/approval: where a person who approves a wave here is led when GitHub sends them back. What
// it sent is in the address's fragment (server/src/returned.ts), and is given to the engine once. An
// approval GitHub took leads on to the wave; for any other, and whenever the page is opened again, how it went.
import type { AreaProps } from "@console/contract";
import { Reading, RefusedCallout, useFresh } from "@console/contract/fresh";
import { day, runAt } from "@console/jobs";
import { Callout, OutLink } from "@sustenaut/ui";
import { useEffect, useMemo, useRef, useState } from "react";
import { clientOf, type Approval } from "./client";

const GRANTS = "https://github.com/settings/apps/authorizations";

function Links({ children }: { children: React.ReactNode }) {
  return <span className="flex flex-wrap items-center gap-4">{children}</span>;
}
const Waits = () => (
  <a className="text-link underline" href="/releases">
    See what waits
  </a>
);
const Grants = () => <OutLink href={GRANTS}>Apps you authorised at GitHub</OutLink>;

const TONES = { approving: "neutral", approved: "success", refused: "danger", unknown: "warning" } as const;
const title = ({ state, login }: Approval) =>
  ({
    approving: "Approving the wave…",
    approved: login ? `Approved by ${login} on GitHub.` : "Approved on GitHub.",
    refused: "Refused.",
    unknown: "It may be approved, or not.",
  })[state];

function Outcome({ of }: { of: Approval }) {
  return (
    <>
      <Callout tone={TONES[of.state]}>
        <strong>{title(of)}</strong> {of.said}
      </Callout>
      <p className="m-0 text-sm text-muted">
        Wave {of.wave}, {day(new Date(of.at * 1000).toISOString())}.
      </p>
      {of.record.length > 0 && (
        <section aria-labelledby="record" className="flex flex-col gap-2">
          <h2 id="record" className="m-0 font-display text-lg font-extrabold">
            GitHub&apos;s own record
          </h2>
          <ul className="m-0 pl-5">
            {of.record.map((r, n) => (
              <li key={n} className="break-words">
                {`${r.login}: ${r.state}${r.comment && `, “${r.comment}”`}`}
              </li>
            ))}
          </ul>
        </section>
      )}
      {of.standing && (
        <Callout tone="warning">
          What you authorised may still stand. Revoke “Sustenaut console approvals” in the list there: <Grants />
        </Callout>
      )}
      <Links>
        <a className="text-link underline" href={runAt(`wave:${of.wave}`)}>
          The wave, step by step
        </a>
        <OutLink href={of.url}>{of.state === "refused" ? "Approve on GitHub" : "See it on GitHub"}</OutLink>
      </Links>
    </>
  );
}

function Last({ service, every, onGo, sent }: AreaProps & { sent?: { code: string; state: string } }) {
  const client = useMemo(() => clientOf(service), [service]);
  const once = useRef(sent); // GitHub's code works once: every later read asks how it went
  const read = useFresh(
    service,
    "approval",
    () => {
      const now = once.current;
      once.current = undefined;
      return now ? client.approve(now) : client.last();
    },
    (it) => (it.last?.state === "approving" ? every : undefined),
  );
  const now = read.it?.last;
  const on =
    sent && now?.round === sent.state && now.state === "approved" && !now.said && !now.standing
      ? runAt(`wave:${now.wave}`)
      : undefined;
  useEffect(() => {
    if (on) onGo(on);
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Reading of={read} what="how your approval went">
      {({ last, problem }) => {
        // Until the engine answers with what came of this visit's own code, nothing else passes for it.
        // Once it does, an answer to the code itself that never arrived is no matter.
        const lost = sent && last?.round !== sent.state;
        return (
          <>
            {lost && (
              <>
                <RefusedCallout problem={problem} />
                <Callout tone="warning">
                  The engine has no outcome of the approval you just gave at GitHub. See whether its wave still waits,
                  and approve it again if so.
                </Callout>
                <Links>
                  <Waits />
                  <Grants />
                </Links>
                {last && <h2 className="m-0 font-display text-lg font-extrabold">An earlier approval of yours</h2>}
              </>
            )}
            {last && <Outcome of={last} />}
            {!last && !lost && (
              <>
                <p className="m-0">You have approved no wave here since the engine started.</p>
                <Links>
                  <Waits />
                </Links>
              </>
            )}
          </>
        );
      }}
    </Reading>
  );
}

export function Approved(props: AreaProps) {
  const { query, onQuery } = props;
  const [{ code, state, error }] = useState(() => {
    const said = new URLSearchParams(location.hash.slice(1) || query);
    return { code: said.get("code"), state: said.get("state"), error: said.get("error") };
  });
  // The code leaves the address at once: it would stay in the browser's history.
  useEffect(() => {
    if (query || location.hash) onQuery("");
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps
  // Said, and never passed over: the page would else show an earlier approval as this one.
  if (error === "unreadable")
    return (
      <>
        <Callout tone="warning">What GitHub sent back can&apos;t be read, so nothing was approved here.</Callout>
        <Links>
          <Waits />
          <Grants />
        </Links>
      </>
    );
  if (error)
    return (
      <>
        <Callout tone="warning">
          {error === "access_denied" ? "You did not authorise it at GitHub" : "GitHub did not authorise it"}, so nothing
          was approved.
        </Callout>
        <Links>
          <Waits />
        </Links>
      </>
    );
  return <Last {...props} sent={code && state ? { code, state } : undefined} />;
}
