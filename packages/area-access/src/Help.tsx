// The Access page's first tab: how it works. It needs nothing from the engine, so it is there at once.
import { Panel } from "@sustenaut/ui";
import type { ReactNode } from "react";

const Tab = ({ id, children }: { id: string; children: string }) => (
  <a className="font-semibold text-link underline" href={`/access?tab=${id}`}>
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
        A person gets what they may do from the <b>sets</b> they are in. A set is a named group of permissions, such as
        everything a reviewer of documents needs.
      </p>
      <Panel eyebrow="Find your way" title="What each tab is for">
        <Lines>
          <li>
            <Tab id="team">Team</Tab> shows everyone, and a dot for each set they are in. Choose a name to see that
            person's access, change it, or read its log.
          </li>
          <li>
            <Tab id="state">State</Tab> shows the change being applied now, and whether the sign-in service holds what
            was agreed here.
          </li>
          <li>
            <Tab id="danger">Danger zone</Tab> is where you invite someone, make a set or change what a set holds. It
            needs the permission access-proposer.
          </li>
        </Lines>
      </Panel>
      <Panel eyebrow="Change something" title="What happens when you confirm">
        <Lines>
          <li>You see a list of what will change. Confirming it is the approval: nobody else has to agree.</li>
          <li>The change is recorded as a pull request, merged once its checks pass, and then applied.</li>
          <li>One change runs at a time for the whole team. Until it ends, the buttons wait and say why.</li>
        </Lines>
      </Panel>
      <Panel eyebrow="Good to know" title="Controllers, and people who leave">
        <Lines>
          <li>
            A controller has the permissions of every set without being in one, so their row shows rings, not dots.
            Controllers are not changed on this page.
          </li>
          <li>
            Only a controller can remove a person or put them back, on that person's page. The account is switched off
            at once and deleted 30 days later; until then it can be put back.
          </li>
        </Lines>
      </Panel>
    </div>
  );
}
