// The console as an app of the frame (@sustenaut/frame): its name, how its people sign in and out,
// what its areas' pages are given, and what runs at the services.
import { jobs } from "@console/area-jobs";
import { services as engineServices } from "@console/area-services";
import { here, type Area, type Given, type Me, type Service } from "@console/contract";
import { asking, Frame, SignedIn, useEach, type App } from "@sustenaut/frame/page";
import { apps } from "./apps";
import { moved } from "./moved";
import { RunningWork, useRunning, type Pace } from "./work";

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

const app: App = {
  brand: "Sustenaut",
  mark: <Mark />,
  called: "the console",
  // oauth2-proxy's, which stands in front of the console's server.
  signIn: (back) => `/oauth2/start?rd=${encodeURIComponent(back)}`,
  signOut: "/oauth2/sign_out?rd=%2F",
  outside: ["/oauth2/"],
  moved,
};

export function Console({ areas, pace }: { areas: Area[]; pace?: Pace }) {
  return <SignedIn app={app}>{(me) => <Signed areas={areas} me={me} pace={pace} />}</SignedIn>;
}

/** The service of an area, whose own site is at `site`. */
const serviceOf = (key: string, site: string): Service => ({
  ...asking(key, app.called),
  page: (path) => {
    const to = new URL(path, site);
    return to.origin === new URL(site).origin ? to.href : site;
  },
});

function Signed({ areas, me, pace }: { areas: Area[]; me: Me; pace?: Pace }) {
  const running = useRunning(pace);
  const service = useEach(({ key, service = "" }: Pick<Area, "key" | "service">) => serviceOf(key, me.sites[service]));
  return (
    <Frame<Area, Given>
      app={app}
      me={me}
      areas={here(areas, me)}
      pages={apps}
      given={(area) => ({
        service: service(area),
        jobs: service(jobs),
        services: service(engineServices),
        every: pace?.(true) ?? 3000,
      })}
      landing={<RunningWork running={running} />}
      below={(area) => <RunningWork running={running} area={area.key} />}
    />
  );
}
