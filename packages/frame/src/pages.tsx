// The frame's own pages: the landing page and one page for each area.
import { LinkCard, OutLink, PageHeading } from "@sustenaut/ui";
import type { ReactNode } from "react";
import type { OfferedAction, OfferedArea } from "./index";
import { begun } from "./words";

const focus = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent";
const panel = "rounded-panel border border-rule bg-surface";

/** An action's link: another site opens beside the app, which stays where it is; a page of the app's
 *  own takes its place. */
function ActionLink({ action, children }: { action: OfferedAction; children: string }) {
  if (!action.inside)
    return (
      <OutLink href={action.href} variant="action" className="self-start">
        {children}
      </OutLink>
    );
  return (
    <a href={action.href} className={`inline-flex min-h-8 items-center self-start font-semibold text-link ${focus}`}>
      {children}
    </a>
  );
}

type Shown = { areas: Pick<OfferedArea, "watch">[]; called: string };

/** What can need a person but that the app can't read yet, each with where to look. Never "nothing
 *  needs you": the app does not know. */
export function ToLookAt({ areas, called }: Shown) {
  const watched = areas.flatMap((a) => (a.watch ? [a.watch] : []));
  if (watched.length === 0) return <p className="m-0 text-muted">No page of yours has anything that waits for you.</p>;
  return (
    <>
      <p className="m-0 text-muted">{begun(called)} can't read these yet, so look at each one:</p>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {watched.map((w) => (
          <li key={w.action.id}>
            <ActionLink action={w.action}>{w.what}</ActionLink>
          </li>
        ))}
      </ul>
    </>
  );
}

/** `children` is what the app adds between what may need the person and the areas. */
export function Landing({ areas, called, children }: { areas: OfferedArea[]; called: string; children?: ReactNode }) {
  return (
    <>
      <h1 className="m-0 font-display text-3xl font-extrabold">What do you want to do?</h1>
      {areas.some((a) => a.watch) && (
        <section aria-labelledby="needs" className={`flex flex-col gap-2 px-5 py-4 ${panel}`}>
          <h2 id="needs" className="m-0 font-display text-xl font-extrabold">
            What may need you
          </h2>
          <ToLookAt areas={areas} called={called} />
        </section>
      )}
      {children}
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
                <ActionLink key={a.id} action={a}>
                  {a.title}
                </ActionLink>
              ))}
          </article>
        ))}
      </section>
    </>
  );
}

/** A page of an area's own: the frame gives the heading, the area everything under it. */
export function OwnPage({ title, about, children }: { title: string; about?: ReactNode; children: ReactNode }) {
  return (
    <>
      <PageHeading title={title} lede={about} />
      {children}
    </>
  );
}

/** An area without pages of its own: what can be done there. `children` is what the app adds below. */
export function AreaPage({ area, children }: { area: OfferedArea; children?: ReactNode }) {
  return (
    <>
      <PageHeading title={area.label} lede={area.about} />
      <ul aria-label="Actions" className="m-0 flex list-none flex-col gap-3 p-0">
        {area.actions.map((a) => (
          <li key={a.id}>
            <LinkCard
              title={a.title}
              note={a.help}
              href={a.blocked ? undefined : a.href}
              newTab={!a.inside}
              needs={a.blocked}
            />
          </li>
        ))}
      </ul>
      {children}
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
