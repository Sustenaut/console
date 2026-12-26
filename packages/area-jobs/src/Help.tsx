// The Jobs page's first tab: how it works. It needs nothing from the engine, so it is there at once.
import { Panel } from "@sustenaut/ui";
import type { ReactNode } from "react";

const Tab = ({ to, children }: { to: string; children: string }) => (
  <a className="font-semibold text-link underline" href={`/jobs?tab=${to}`}>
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
        A job is something the platform can do for you, such as updating every repository or starting a release wave.
        Each time one is started, that is a run, and it has a page of its own.
      </p>
      <Panel eyebrow="Find your way" title="What each tab is for">
        <Lines>
          <li>
            <Tab to="start">Start</Tab> lists every job, says when it next runs by itself, and starts it for you.
          </li>
          <li>
            <Tab to="runs">Runs</Tab> shows what goes on now, step by step, with what you can do about it, and how the
            earlier ones went.
          </li>
        </Lines>
      </Panel>
      <Panel eyebrow="Before you start one" title="What happens when you press the button">
        <Lines>
          <li>It first says what it will do. Nothing starts until you confirm.</li>
          <li>One run of a job goes at a time. While one is going, the button says so.</li>
          <li>Running a scheduled job now changes nothing about its next time.</li>
          <li>
            If a job can be cancelled while it starts, you get a Cancel button. What was started ends first and is then
            undone, so that nothing is left half done.
          </li>
        </Lines>
      </Panel>
      <Panel eyebrow="Work on the sign-in service" title="An admin window, or a freeze">
        <Lines>
          <li>
            An <b>admin window</b> opens the sign-in service's admin tunnel, so that you can work on it from a laptop.
            Nothing else stops. It closes by itself at the end you give.
          </li>
          <li>
            A <b>freeze</b> stops changes to accounts, clients and permissions while the sign-in service is updated.
            People can still sign in. It never ends by itself: someone unfreezes it.
          </li>
          <li>Only one of them is on at a time, for the whole team.</li>
        </Lines>
      </Panel>
    </div>
  );
}
