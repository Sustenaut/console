// The console's own pages: the landing page and one page for each area.
import type { OfferedAction, OfferedArea, Running } from "@console/contract";
import { ExternalIcon } from "@sustenaut/ui";
import { RunningWork } from "./work";

const focus = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent";
const panel = "rounded-panel border border-rule bg-surface";

/** An action done on one of today's sites: opened beside the console, which stays where it is. */
function OutLink({ action, className, children }: { action: OfferedAction; className: string; children: string }) {
  return (
    <a href={action.href} target="_blank" rel="noopener" className={`${className} ${focus}`}>
      {children} <ExternalIcon />
    </a>
  );
}

/** What can need a person but that the console can't read yet, each with where to look. Never
 *  "nothing needs you": the console does not know. */
export function ToLookAt({ areas }: { areas: OfferedArea[] }) {
  const watched = areas.flatMap((a) => (a.watch ? [a.watch] : []));
  if (watched.length === 0) return <p className="m-0 text-muted">No page of yours has anything that waits for you.</p>;
  return (
    <>
      <p className="m-0 text-muted">The console can't read these yet, so look at each one:</p>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {watched.map((w) => (
          <li key={w.action.id}>
            <OutLink action={w.action} className="inline-flex min-h-8 items-center gap-1 font-semibold text-link">
              {w.what}
            </OutLink>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Landing({ areas, running }: { areas: OfferedArea[]; running?: Running }) {
  return (
    <>
      <h1 className="m-0 font-display text-3xl font-extrabold">What do you want to do?</h1>
      {areas.some((a) => a.watch) && (
        <section aria-labelledby="needs" className={`flex flex-col gap-2 px-5 py-4 ${panel}`}>
          <h2 id="needs" className="m-0 font-display text-xl font-extrabold">
            What may need you
          </h2>
          <ToLookAt areas={areas} />
        </section>
      )}
      <RunningWork running={running} />
      <section
        aria-label="Areas and actions"
        className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-4"
      >
        {areas.map((area) => (
          <article key={area.key} className={`flex flex-col gap-1.5 px-5 py-4 ${panel}`}>
            <h2 className="m-0 font-display text-lg font-extrabold">
              <a href={area.href} className={`text-ink underline-offset-4 hover:underline ${focus}`}>
                {area.label}
              </a>
            </h2>
            <p className="m-0 mb-1 text-sm text-muted">{area.about}</p>
            {area.actions
              .filter((a) => !a.blocked)
              .map((a) => (
                <OutLink
                  key={a.id}
                  action={a}
                  className="inline-flex min-h-8 items-center gap-1 self-start font-semibold text-link"
                >
                  {a.title}
                </OutLink>
              ))}
          </article>
        ))}
      </section>
    </>
  );
}

const row = "flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4";

/** An action, pressed anywhere on its row. The link's name is the title alone, for a screen reader. */
function Row({ action: a }: { action: OfferedAction }) {
  return (
    <a
      href={a.href}
      target="_blank"
      rel="noopener"
      aria-labelledby={`title-${a.id}`}
      aria-describedby={`help-${a.id}`}
      className={`group text-ink no-underline transition-colors hover:bg-sunken ${row} focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-accent`}
    >
      <span className="min-w-0 flex-1">
        <span id={`title-${a.id}`} className="block font-bold group-hover:text-link group-hover:underline">
          {a.title}
        </span>
        <span id={`help-${a.id}`} className="block text-sm text-muted">
          {a.help}
        </span>
      </span>
      <span className="text-muted group-hover:text-link">
        <ExternalIcon />
      </span>
    </a>
  );
}

/** One this person may not use: what it is, and what it needs. It goes nowhere, so nothing hovers. */
function Blocked({ action: a }: { action: OfferedAction }) {
  return (
    <div className={row}>
      <span className="min-w-0 flex-[1_1_18rem]">
        <span className="block font-bold">{a.title}</span>
        <span className="block text-sm text-muted">{a.help}</span>
      </span>
      <span className="text-sm font-semibold text-muted">{a.blocked}</span>
    </div>
  );
}

export function AreaPage({ area, running }: { area: OfferedArea; running?: Running }) {
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 font-display text-3xl font-extrabold">{area.label}</h1>
        <p className="m-0 max-w-[65ch] text-muted">{area.about}</p>
      </div>
      <ul
        aria-label="Actions"
        className={`m-0 flex list-none flex-col divide-y divide-rule overflow-hidden p-0 ${panel}`}
      >
        {area.actions.map((a) => (
          <li key={a.id}>{a.blocked ? <Blocked action={a} /> : <Row action={a} />}</li>
        ))}
      </ul>
      <RunningWork running={running} area={area.key} />
    </>
  );
}

export function NotFound() {
  return (
    <>
      <h1 className="m-0 font-display text-3xl font-extrabold">No such page</h1>
      <p className="m-0">
        It does not exist, or none of your roles reaches it. <a href="/">Go to the landing page</a>.
      </p>
    </>
  );
}
