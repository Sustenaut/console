// The container: who is signed in, the frame, and the page the address names.
import { jobs } from "@console/area-jobs";
import { services as engineServices } from "@console/area-services";
import { offered, type Area, type Me, type Service } from "@console/contract";
import { AccountMenu, ActionSearch, BarPanel, ConsoleFrame, DarkModeSwitch, LineIcon } from "@sustenaut/ui";
import { useEffect, useRef, useState } from "react";
import { apps } from "./apps";
import { navigate, setQuery, useAddress } from "./navigate";
import { AppPage, AreaPage, Landing, NotFound, ToLookAt } from "./pages";
import { serviceOf } from "./service";
import { useSidebar } from "./sidebar";
import { useTheme } from "./theme";
import { useRunning, type Pace } from "./work";

const BRAND = "Sustenaut";

function Mark() {
  return (
    <svg className="size-[34px]" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="48" fill="#F3EFE2" />
      <path d="M50 80 V52" stroke="#1F6B35" strokeWidth="7" strokeLinecap="round" />
      <path d="M50 54 C36 54 26 45 24 30 C40 30 50 40 50 54 Z" fill="#5BC236" />
      <path d="M50 50 C50 33 60 22 76 20 C76 38 66 50 50 50 Z" fill="#1F6B35" />
      <path d="M26 82 H74" stroke="#3A2A1E" strokeWidth="7" strokeLinecap="round" />
    </svg>
  );
}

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

export function Console({ areas, pace }: { areas: Area[]; pace?: Pace }) {
  const [answer, setAnswer] = useState<Answer>();
  useEffect(() => void ask().then(setAnswer), []);
  if (!answer) return <p className="p-8 text-muted">Opening the console…</p>;
  if ("me" in answer) return <Signed areas={areas} me={answer.me} pace={pace} />;
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 p-8" role="alert">
      <h1 className="m-0 font-display text-2xl font-extrabold">
        {answer.problem === "signed-out" ? "You are signed out" : "The console could not find out who you are"}
      </h1>
      <p className="m-0">
        {answer.problem === "signed-out" ? (
          <a href={`/oauth2/start?rd=${encodeURIComponent(location.pathname + location.search)}`}>Sign in again</a>
        ) : (
          <a href={location.pathname + location.search} target="_self">
            Try again
          </a>
        )}
      </p>
    </main>
  );
}

function Signed({ areas: all, me, pace }: { areas: Area[]; me: Me; pace?: Pace }) {
  const { path, query } = useAddress();
  const sidebar = useSidebar();
  const { dark, toggle } = useTheme();
  const running = useRunning(pace);
  const [open, setOpen] = useState<"search" | "bell" | "account">();
  const opener = (what: typeof open) => (is: boolean) => setOpen((now) => (is ? what : now === what ? undefined : now));
  const areas = offered(all, me);
  // An area with its own pages has every address below it too, and says what each adds to the breadcrumbs.
  const area = areas.find((a) => a.href === path || (apps[a.key] && path.startsWith(`${a.href}/`)));
  const app = area && apps[area.key];
  const below = area ? path.slice(area.href.length + 1) : "";
  const inner = app?.crumbs(below) ?? [];
  const crumbs = [
    { label: "Home", href: "/" },
    ...(area ? [{ label: area.label, href: area.href }] : path === "/" ? [] : [{ label: "No such page" }]),
    ...inner,
  ];
  // A page may say what it is called once it has read that.
  const [named, setNamed] = useState({ path: "", name: "" });
  const title = named.path === path ? named.name : crumbs.at(-1)!.label;
  const under = inner.at(-1)?.about;
  // One for each area while the console is open: an area may keep what it read by it.
  const services = useRef(new Map<string, Service>());
  const serviceFor = ({ key, service = "" }: Pick<Area, "key" | "service">) => {
    if (!services.current.has(key)) services.current.set(key, serviceOf(key, me.sites[service]));
    return services.current.get(key)!;
  };

  const first = useRef(true);
  useEffect(() => {
    document.title = path === "/" ? BRAND : `${title} · ${BRAND}`;
  }, [path, title]);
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
      brand={{ href: "/", label: `${BRAND}, to the landing page`, mark: <Mark /> }}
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
            <ToLookAt areas={areas} />
          </BarPanel>
          <AccountMenu name={me.email} roles={me.permissions} open={open === "account"} onOpen={opener("account")}>
            <a
              href="/oauth2/sign_out?rd=%2F"
              className="inline-flex min-h-control items-center font-semibold text-link"
            >
              Sign out
            </a>
          </AccountMenu>
        </>
      }
    >
      {path === "/" ? (
        <Landing areas={areas} running={running} />
      ) : area && app ? (
        <AppPage title={title} about={below ? under && <span className="text-sm break-all">{under}</span> : area.about}>
          <app.Page
            key={path}
            path={below}
            query={query}
            onQuery={setQuery}
            onGo={navigate}
            onName={(name) => setNamed({ path, name })}
            service={serviceFor(area)}
            jobs={serviceFor(jobs)}
            services={serviceFor(engineServices)}
            every={pace?.(true) ?? 3000}
          />
        </AppPage>
      ) : area ? (
        <AreaPage area={area} running={running} />
      ) : (
        <NotFound />
      )}
    </ConsoleFrame>
  );
}
