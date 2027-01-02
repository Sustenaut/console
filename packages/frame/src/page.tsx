// The container in the browser: who is signed in, the frame around every page, and the page the
// address names. What is an app's own is given to it: its name and mark, how its people sign in and
// out, its areas, and what its pages get.
import { AccountMenu, ActionSearch, BarPanel, ConsoleFrame, DarkModeSwitch, LineIcon } from "@sustenaut/ui";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Pages } from "./app";
import { offered, type Area, type Me, type OfferedArea } from "./index";
import { navigate, setQuery, useAddress, type Addresses } from "./navigate";
import { AreaPage, Landing, NotFound, OwnPage, ToLookAt } from "./pages";
import { useSidebar } from "./sidebar";
import { useTheme } from "./theme";
import { begun } from "./words";

export { asking } from "./asking";

/** An app's own name and ways, the same on every page. */
export type App = Addresses & {
  /** Beside the mark, and in the browser's tab. */
  brand: string;
  mark: ReactNode;
  /** What the app is called within a sentence: "the console". */
  called: string;
  /** Where a person signs in, to come back to `back`, a path and query of this site. */
  signIn: (back: string) => string;
  signOut: string;
};

type Answer = { me: Me } | { problem: "signed-out" | "unread" };

async function ask(): Promise<Answer> {
  try {
    const answer = await fetch("/api/me", { headers: { accept: "application/json" } });
    if (answer.status === 401) return { problem: "signed-out" };
    return answer.ok ? { me: (await answer.json()) as Me } : { problem: "unread" };
  } catch {
    return { problem: "unread" };
  }
}

/** Draws `children` for the person signed in; for nobody, says so and how to sign in. */
export function SignedIn({ app, children }: { app: App; children: (me: Me) => ReactNode }) {
  const [answer, setAnswer] = useState<Answer>();
  useEffect(() => void ask().then(setAnswer), []);
  if (!answer) return <p className="p-8 text-muted">Opening {app.called}…</p>;
  if ("me" in answer) return children(answer.me);
  const here = location.pathname + location.search;
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 p-8" role="alert">
      <h1 className="m-0 font-display text-2xl font-extrabold">
        {answer.problem === "signed-out" ? "You are signed out" : `${begun(app.called)} could not find out who you are`}
      </h1>
      <p className="m-0">
        {answer.problem === "signed-out" ? (
          <a href={app.signIn(here)}>Sign in again</a>
        ) : (
          <a href={here} target="_self">
            Try again
          </a>
        )}
      </p>
    </main>
  );
}

/** One of `make`'s for each area while the app is open: an area may keep what it read by it. */
export function useEach<A extends Pick<Area, "key">, S>(make: (area: A) => S): (area: A) => S {
  const made = useRef(new Map<string, S>());
  return (area) => {
    if (!made.current.has(area.key)) made.current.set(area.key, make(area));
    return made.current.get(area.key)!;
  };
}

export function Frame<A extends Area, Given>({
  app,
  me,
  areas: all,
  pages,
  given,
  landing,
  below: under,
}: {
  app: App;
  me: Me;
  areas: A[];
  /** The areas whose pages are drawn here, by key. The others' actions open other sites. */
  pages: Record<string, Pages<Given>>;
  /** What this app gives a page of `area`, besides what every page is given. */
  given: (area: OfferedArea<A>) => Given;
  /** What the app adds to the landing page, above the areas. */
  landing?: ReactNode;
  /** What it adds to the page of an area without pages of its own, below its actions. */
  below?: (area: OfferedArea<A>) => ReactNode;
}) {
  const { path, query } = useAddress(app);
  const sidebar = useSidebar();
  const { dark, toggle } = useTheme();
  const [open, setOpen] = useState<"search" | "bell" | "account">();
  const opener = (what: typeof open) => (is: boolean) => setOpen((now) => (is ? what : now === what ? undefined : now));
  const areas = offered(all, me);
  const pagesOf = ({ key }: { key: string }) => (Object.hasOwn(pages, key) ? pages[key] : undefined);
  // An area with its own pages has every address below it too, and says what each adds to the breadcrumbs.
  const area = areas.find((a) => a.href === path || (pagesOf(a) && path.startsWith(`${a.href}/`)));
  const own = area && pagesOf(area);
  const below = area ? path.slice(area.href.length + 1) : "";
  const inner = own?.crumbs(below) ?? [];
  const crumbs = [
    { label: "Home", href: "/" },
    ...(area ? [{ label: area.label, href: area.href }] : path === "/" ? [] : [{ label: "No such page" }]),
    ...inner,
  ];
  // A page may say what it is called once it has read that.
  const [named, setNamed] = useState({ path: "", name: "" });
  const title = named.path === path ? named.name : crumbs.at(-1)!.label;
  const about = inner.at(-1)?.about;

  const first = useRef(true);
  useEffect(() => {
    document.title = path === "/" ? app.brand : `${title} · ${app.brand}`;
  }, [path, title, app.brand]);
  useEffect(() => {
    // A page load puts the reader at the top of the new page; so does this.
    if (!first.current) {
      sidebar.followed();
      document.getElementById("page")?.focus({ preventScroll: true });
      scrollTo(0, 0);
    }
    first.current = false;
  }, [path]);

  return (
    <ConsoleFrame
      brand={{ href: "/", label: `${app.brand}, to the landing page`, mark: app.mark }}
      crumbs={[
        ...crumbs.slice(0, -1),
        {
          // A long name is cut here; the heading has all of it.
          label: (
            <span title={title} className="inline-block max-w-[min(20rem,100%)] truncate align-bottom">
              {title}
            </span>
          ),
        },
      ]}
      areas={areas.map(({ key, label, href, icon }) => ({ key, label, href, icon, current: href === area?.href }))}
      sidebar={sidebar.mode}
      onSidebar={sidebar.set}
      tools={
        <>
          <ActionSearch
            actions={areas.flatMap((a) => a.actions.map((x) => ({ ...x, area: a.label })))}
            open={open === "search"}
            onOpen={opener("search")}
            onGo={(a) => {
              const to = new URL(a.href, location.href);
              if (to.origin === location.origin) navigate(to.pathname + to.search);
              else window.open(to.href, "_blank", "noopener");
            }}
          />
          <DarkModeSwitch dark={dark} onToggle={toggle} />
          <BarPanel
            label="Notifications"
            open={open === "bell"}
            onOpen={opener("bell")}
            trigger={<LineIcon d="M6 16V10a6 6 0 0 1 12 0v6l2 2H4zM10 21h4" />}
          >
            <ToLookAt areas={areas} called={app.called} />
          </BarPanel>
          <AccountMenu name={me.name} roles={me.permissions} open={open === "account"} onOpen={opener("account")}>
            <a href={app.signOut} className="inline-flex min-h-control items-center font-semibold text-link">
              Sign out
            </a>
          </AccountMenu>
        </>
      }
    >
      {path === "/" ? (
        <Landing areas={areas} called={app.called}>
          {landing}
        </Landing>
      ) : area && own ? (
        <OwnPage title={title} about={below ? about && <span className="text-sm break-all">{about}</span> : area.about}>
          <own.Page
            key={path}
            path={below}
            query={query}
            onQuery={setQuery}
            onGo={navigate}
            onName={(name) => setNamed({ path, name })}
            {...given(area)}
          />
        </OwnPage>
      ) : area ? (
        <AreaPage area={area}>{under?.(area)}</AreaPage>
      ) : (
        <NotFound />
      )}
    </ConsoleFrame>
  );
}
