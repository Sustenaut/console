// What a look at one unit found, need by need: what is not ready first, the rest a line that opens.
import { local, needWords } from "@console/jobs";
import { Disclosure, Tag, type Tone } from "@sustenaut/ui";
import type { Counts, Need, NeedState } from "./client";

/** Each state in the colour it has everywhere here; the worst first. */
const STATES: [NeedState, Tone][] = [
  ["missing", "danger"],
  ["drift", "danger"],
  ["blocked", "warning"],
  ["unknown", "warning"],
  ["skipped", "neutral"],
  ["ready", "success"],
];
const TONES = Object.fromEntries(STATES) as Record<NeedState, Tone>;

export const wanting = (counts: Counts) =>
  STATES.some(([state]) => state !== "ready" && state !== "skipped" && counts[state]);

export const Counted = ({ counts }: { counts: Counts }) => (
  <span className="flex flex-wrap gap-2">
    {STATES.filter(([state]) => counts[state]).map(([state, tone]) => (
      <Tag key={state} tone={tone}>{`${counts[state]} ${needWords(state)}`}</Tag>
    ))}
  </span>
);

function Row({ need: n }: { need: Need }) {
  const open = n.state === "missing" || n.state === "drift";
  const todo = [open && n.heals && "A heal makes this.", n.state !== "ready" && n.fix].filter(Boolean).join(" ");
  return (
    <li className="flex flex-col gap-1 border-b border-rule py-3 last:border-0">
      <span className="flex flex-wrap items-baseline gap-2">
        <Tag tone={TONES[n.state]}>{needWords(n.state)}</Tag>
        <code className="font-semibold break-all">{n.id}</code>
      </span>
      {n.found && <span className="text-sm break-words">{local(n.found)}</span>}
      {n.details.map((d) => (
        <span key={d} className="text-sm break-words text-muted">
          {local(d)}
        </span>
      ))}
      {todo && <span className="text-sm font-semibold break-words">{todo}</span>}
    </li>
  );
}

const Rows = ({ label, needs }: { label: string; needs: Need[] }) => (
  <ul aria-label={label} className="m-0 list-none p-0">
    {needs.map((n) => (
      <Row key={n.id} need={n} />
    ))}
  </ul>
);

export function Needs({ needs }: { needs: Need[] }) {
  if (needs.length === 0) return <p className="m-0 text-muted">It declares no needs.</p>;
  const ready = needs.filter((n) => n.state === "ready");
  const rest = STATES.flatMap(([state]) => (state === "ready" ? [] : needs.filter((n) => n.state === state)));
  return (
    <>
      {rest.length > 0 ? (
        <Rows label="Needs that are not ready" needs={rest} />
      ) : (
        <p className="m-0">Every need is ready.</p>
      )}
      {ready.length > 0 && (
        <Disclosure summary={`${ready.length} ready`}>
          <Rows label="Needs that are ready" needs={ready} />
        </Disclosure>
      )}
    </>
  );
}
