// How a repository stands: the release board's grades, each with what took letters off, and what the
// last nightly did there. The engine gives both (its standing.py).
import { OutLink, cn } from "@sustenaut/ui";
import { useId } from "react";
import { SUBJECTS, type Grade, type Grades, type Letter, type Nightly } from "./client";

/** SonarQube's colours, as the board has them. */
const COLOURS: Record<Letter, string> = {
  A: "bg-[#2e9e4f]",
  B: "bg-[#8cc63f]",
  C: "bg-[#e6c229]",
  D: "bg-[#f08c2e]",
  E: "bg-[#d9473b]",
};

function Dot({ letter }: { letter: Letter }) {
  return (
    <span
      className={cn(
        "inline-flex size-6 items-center justify-center rounded-full text-sm font-bold text-soil",
        COLOURS[letter],
      )}
    >
      {letter}
    </span>
  );
}

/** Shown under a grade on hover or keyboard focus; on a phone at the foot of the screen. As
 *  @sustenaut/ui's buttons show why they can't be pressed, which it doesn't export. */
const tooltip =
  "invisible fixed inset-x-4 bottom-4 z-20 rounded-control border border-rule bg-surface px-3 py-2 text-sm font-normal text-ink shadow-lg group-focus-within:visible group-hover:visible sm:absolute sm:inset-x-auto sm:top-full sm:bottom-auto sm:left-0 sm:mt-1 sm:w-max sm:max-w-80";

/** What a grade started from, and each thing that took letters off. */
export function Reasons({ of: { start, took, letter } }: { of: Grade }) {
  return (
    <span className="flex flex-col gap-1">
      <span>{start}</span>
      {took.map(({ text, off }) => (
        <span key={text} className="flex justify-between gap-4">
          <span className="min-w-0 break-words">{text}</span>
          <strong>−{off}</strong>
        </span>
      ))}
      <strong className="self-end">= {letter}</strong>
    </span>
  );
}

function Graded({ title, of }: { title: string; of: Grade }) {
  const id = useId();
  return (
    <span className="group relative z-10 inline-flex focus-within:z-30 hover:z-30">
      <button
        type="button"
        aria-label={`${title}: ${of.letter}`}
        aria-describedby={id}
        className="inline-flex cursor-help items-center gap-1.5 rounded-control border-0 bg-transparent p-0 text-sm text-muted"
      >
        {title} <Dot letter={of.letter} />
      </button>
      <span id={id} role="tooltip" className={tooltip}>
        <Reasons of={of} />
      </span>
    </span>
  );
}

export function GradeLine({ of }: { of: Grades }) {
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
      {SUBJECTS.map(([key, title]) => (
        <Graded key={key} title={title} of={of[key]} />
      ))}
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
        <span aria-hidden="true">→</span> Overall <Dot letter={of.overall} />
      </span>
    </span>
  );
}

const SAID = { running: "Nightly is running", failed: "Nightly failed", done: "Nightly passed" };

/** Links to the nightly's job there, and to each of its pull requests that is open. */
export function NightlyLinks({ of }: { of?: Nightly }) {
  if (!of || (!of.state && !of.pulls.length)) return null;
  const { state, url, pulls } = of;
  return (
    <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {state && (
        <span className={cn("relative z-10", state === "failed" && "font-semibold [&_a]:text-bad")}>
          <OutLink href={url}>{SAID[state]}</OutLink>
        </span>
      )}
      {pulls.map((pull) => (
        <span key={pull.number} className="relative z-10" title={pull.title}>
          <OutLink href={pull.url}>{`Nightly pull request #${pull.number}`}</OutLink>
        </span>
      ))}
    </span>
  );
}
