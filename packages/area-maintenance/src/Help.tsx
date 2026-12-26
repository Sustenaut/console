// The Maintenance page's first tab: how it works. It needs nothing from the engine, so it is there at once.
import { Panel } from "@sustenaut/ui";
import type { ReactNode } from "react";

const Tab = ({ to, children }: { to: string; children: string }) => (
  <a className="font-semibold text-link underline" href={`/maintenance?tab=${to}`}>
    {children}
  </a>
);

const Lines = ({ children }: { children: ReactNode }) => (
  <ul className="m-0 flex max-w-prose list-disc flex-col gap-2 pl-5">{children}</ul>
);

export function Help() {
  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 max-w-prose">
        Here you start the scheduled jobs that keep every repository up to date, and hold the sign-in service still
        while someone works on it.
      </p>
      <Panel eyebrow="Find your way" title="What each tab is for">
        <Lines>
          <li>
            <Tab to="runs">Fleet runs</Tab> shows each scheduled job, such as the nightly: when it runs next, how the
            last ones went, and a button to run it now.
          </li>
          <li>
            <Tab to="state">State</Tab> shows the freeze or admin window that is on, step by step, with the button that
            ends it, and the ones before it. It also says what the engine's own deploys wait for.
          </li>
          <li>
            <Tab to="danger">Danger zone</Tab> is where you open an admin window or freeze account changes.
          </li>
        </Lines>
      </Panel>
      <Panel eyebrow="Which one do I need?" title="An admin window, or a freeze">
        <Lines>
          <li>
            An <b>admin window</b> opens the sign-in service's admin tunnel, so that you can work on it from a laptop.
            Nothing else stops. It closes by itself at the end you give.
          </li>
          <li>
            A <b>freeze</b> stops changes to accounts, clients and permissions while the sign-in service is updated.
            People can still sign in. It never ends by itself: someone presses Unfreeze.
          </li>
          <li>Only one of them is on at a time, for the whole team.</li>
          <li>
            You can cancel either while it starts. What was started ends first and is then undone, so that nothing is
            left half open.
          </li>
        </Lines>
      </Panel>
      <Panel eyebrow="Good to know" title="Running a job now">
        <Lines>
          <li>It does the same as at its own time, and its next time stays as it is.</li>
          <li>One run of a job goes at a time. While one is going, the engine refuses another and says so.</li>
        </Lines>
      </Panel>
    </div>
  );
}
