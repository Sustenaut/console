// Releases inside the console: every package at /releases, one at /releases/NAME, and at
// /releases/approved how a wave approved here went.
import type { AreaApp, AreaProps } from "@console/contract";
import { runAt } from "@console/jobs";
import { Approved } from "./Approved";
import { PackageList } from "./List";
import { OnePackage } from "./OnePackage";

/** Where GitHub sends a person back to: the console's App there names this address. */
const APPROVED = "approved";

export const releasesApp: AreaApp = {
  crumbs: (path) => (path ? [{ label: path === APPROVED ? "Your approval" : decodeURIComponent(path) }] : []),
  Page: (props: AreaProps) =>
    props.path === APPROVED ? (
      <Approved {...props} />
    ) : props.path ? (
      <OnePackage {...props} name={decodeURIComponent(props.path)} />
    ) : (
      <PackageList {...props} />
    ),
  work: runAt,
};
