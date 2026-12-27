// Releases inside the console: every package at /releases, and one at /releases/NAME.
import type { AreaApp, AreaProps } from "@console/contract";
import { runAt } from "@console/jobs";
import { PackageList } from "./List";
import { OnePackage } from "./OnePackage";

export const releasesApp: AreaApp = {
  crumbs: (path) => (path ? [{ label: decodeURIComponent(path) }] : []),
  Page: (props: AreaProps) =>
    props.path ? <OnePackage {...props} name={decodeURIComponent(props.path)} /> : <PackageList {...props} />,
  work: runAt,
};
