// /health: whether anything is wrong and whether that can be known, each service with a problem, and
// what ended in the last day.
import type { AreaProps } from "@console/contract";
import { Reading, useFresh } from "@console/contract/fresh";
import { day } from "@console/jobs";
import { Callout } from "@sustenaut/ui";
import { useMemo, type ReactNode } from "react";
import { clientOf, pageOf, type Card, type Signal } from "./client";
import { Severe, Unsure, all, lasted, missing } from "./words";

const MINUTE = 60_000; // what observability keeps an answer for

const row =
  "relative flex flex-col gap-1 rounded-panel border border-rule bg-surface px-5 py-4 hover:outline-2 hover:outline-accent";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="m-0 font-display text-lg font-extrabold">{title}</h2>
      <ul aria-label={title} className="m-0 flex list-none flex-col gap-3 p-0">
        {children}
      </ul>
    </section>
  );
}

const To = ({ name }: { name: string }) => (
  // The whole row leads there.
  <a className="font-bold break-all text-ink after:absolute after:inset-0" href={pageOf(name)}>
    {name}
  </a>
);

/** One service: the worst of what is wrong in words, and how much more there is. */
function Problem({ of: { name, severity, since, signals } }: { of: Card }) {
  const worst = signals.filter((s) => s.severity === severity);
  const more = signals.length - worst.length;
  return (
    <li className={row}>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {severity !== "info" && <Severe of={severity} />}
        <To name={name} />
        <span className="text-sm text-muted">since {day(since)}</span>
      </span>
      <span className="break-words">{all(worst.map((s) => s.title))}</span>
      {more > 0 && <span className="text-sm text-muted">{`and ${more} less serious`}</span>}
    </li>
  );
}

function Watching({ of: s }: { of: Signal }) {
  return (
    <li className={row}>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Severe of={s.severity} />
        <span className="font-bold break-words">{s.title}</span>
        <span className="text-sm text-muted">since {day(s.started)}</span>
      </span>
      <span>{s.restore}</span>
      <a className="self-start text-sm text-link underline" href={pageOf(s.about)}>{`Open ${s.about}`}</a>
    </li>
  );
}

function Ended({ of: s }: { of: Signal }) {
  return (
    <li className={row}>
      <span className="flex flex-wrap items-baseline gap-x-3">
        <To name={s.about} />
        <span className="break-words">{s.title}</span>
      </span>
      <span className="text-sm text-muted">{`${day(s.started)}, for ${lasted(s.started, s.ended!)}`}</span>
    </li>
  );
}

export function Now({ service }: AreaProps) {
  const client = useMemo(() => clientOf(service), [service]);
  const now = useFresh(service, "now", client.now, () => MINUTE);
  return (
    <Reading of={now} what="what is wrong">
      {(found) => {
        const wrong = found.services.filter((c) => c.severity !== "info");
        const noted = found.services.filter((c) => c.severity === "info");
        return (
          <>
            <Unsure lines={missing(found, found.watching.length > 0)} empty={!wrong.length} />
            {found.sure && !wrong.length && (
              <Callout tone="success">{`Nothing is wrong. The rules last ran ${day(found.ran!)}.`}</Callout>
            )}
            {wrong.length > 0 && (
              <Section title="Wrong now">
                {wrong.map((c) => (
                  <Problem key={c.name} of={c} />
                ))}
              </Section>
            )}
            {found.watching.length > 0 && (
              <Section title="The watching itself">
                {found.watching.map((s) => (
                  <Watching key={`${s.rule} ${s.subject}`} of={s} />
                ))}
              </Section>
            )}
            {noted.length > 0 && (
              <Section title="Good to know">
                {noted.map((c) => (
                  <Problem key={c.name} of={c} />
                ))}
              </Section>
            )}
            {found.ended.length > 0 && (
              <Section title="Ended in the last day">
                {found.ended.map((s) => (
                  <Ended key={`${s.rule} ${s.subject} ${s.key}`} of={s} />
                ))}
              </Section>
            )}
          </>
        );
      }}
    </Reading>
  );
}
