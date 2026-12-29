// Health inside the console: what is wrong now and the SLAs at /health, one service at /health/NAME (or
// /health/OWNER/NAME for a repository that is no service).
import type { AreaApp, AreaProps } from "@console/contract";
import { runAt } from "@console/jobs";
import { Tabs } from "@sustenaut/ui";
import { nameIn } from "./client";
import { Now } from "./Now";
import { OneService } from "./OneService";
import { SlaList } from "./Sla";

const Front = (props: AreaProps) => (
  <Tabs
    label="Health"
    value={new URLSearchParams(props.query).get("tab") ?? "now"}
    onChange={(tab) => props.onQuery(tab === "now" ? "" : `tab=${tab}`)}
    tabs={[
      { id: "now", label: "Now", content: <Now {...props} /> },
      { id: "slas", label: "SLAs", content: <SlaList {...props} /> },
    ]}
  />
);

export const healthApp: AreaApp = {
  crumbs: (path) => (path ? [{ label: nameIn(path) }] : []),
  Page: (props: AreaProps) =>
    props.path ? <OneService key={props.path} {...props} name={nameIn(props.path)} /> : <Front {...props} />,
  work: runAt,
};
