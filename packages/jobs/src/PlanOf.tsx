// What a person decides on, before they do: what a heal changes and what it leaves, or a text.
import { OutLink, Tag } from "@sustenaut/ui";
import type { Plan } from "./types";
import { needWords } from "./words";

const LINK = /(https:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])/;

/** A text as it was written, its links followed in a new tab. */
const Written = ({ text }: { text: string }) => (
  <p className="m-0 max-h-96 overflow-auto rounded-control bg-sunken px-4 py-3 break-words whitespace-pre-wrap">
    {text.split(LINK).map((part, i) =>
      i % 2 ? (
        <OutLink key={i} href={part}>
          {part}
        </OutLink>
      ) : (
        part
      ),
    )}
  </p>
);

function Needs({ title, needs }: { title: string; needs: Plan["needs"] }) {
  if (needs.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <h4 className="m-0 text-sm font-bold">{title}</h4>
      <ul aria-label={title} className="m-0 flex list-none flex-col gap-2 p-0">
        {needs.map((n) => (
          <li key={n.need} className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <Tag tone={n.heals ? "warning" : "neutral"}>{needWords(n.state)}</Tag>
            <code className="font-semibold break-all">{n.need}</code>
            {n.change && <span className="w-full text-sm break-words whitespace-pre-wrap text-muted">{n.change}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PlanOf({ plan }: { plan: Plan }) {
  return (
    <section aria-label="The plan" className="flex flex-col gap-4 text-base text-ink">
      {plan.group && (
        <p className="m-0 text-sm text-muted">
          For the group <b>{plan.group}</b> to decide.
        </p>
      )}
      {plan.text && <Written text={plan.text} />}
      <Needs title="What it makes or mends" needs={plan.needs.filter((n) => n.heals)} />
      <Needs title="What it leaves as it is" needs={plan.needs.filter((n) => !n.heals)} />
    </section>
  );
}
