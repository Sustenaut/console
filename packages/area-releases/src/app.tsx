// Releases inside the console: every package at /releases, one at /releases/NAME, and at
// /releases/approval how a wave approved here went.
import type { AreaApp, AreaProps } from "@console/contract";
import { runAt } from "@console/jobs";
import { Approved } from "./Approved";
import { PackageList } from "./List";
import { OnePackage } from "./OnePackage";

/** Where the console's server leads who comes back from GitHub (server/src/returned.ts), and where
 *  GitHub itself led them before that, until the engine names the new address. */
const APPROVAL = ["approval", "approved"];

export const releasesApp: AreaApp = {
  crumbs: (path) => (path ? [{ label: APPROVAL.includes(path) ? "Your approval" : decodeURIComponent(path) }] : []),
  Page: (props: AreaProps) =>
    APPROVAL.includes(props.path) ? (
      <Approved {...props} />
    ) : props.path ? (
      <OnePackage {...props} name={decodeURIComponent(props.path)} />
    ) : (
      <PackageList {...props} />
    ),
  work: runAt,
};
