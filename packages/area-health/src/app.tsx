// Health inside the console: what is wrong now at /health, one service at /health/NAME (or
// /health/OWNER/NAME for a repository that is no service).
import type { AreaApp, AreaProps } from "@console/contract";
import { runAt } from "@console/jobs";
import { nameIn } from "./client";
import { Now } from "./Now";
import { OneService } from "./OneService";

export const healthApp: AreaApp = {
  crumbs: (path) => (path ? [{ label: nameIn(path) }] : []),
  Page: (props: AreaProps) =>
    props.path ? <OneService key={props.path} {...props} name={nameIn(props.path)} /> : <Now {...props} />,
  work: runAt,
};
