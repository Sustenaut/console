// Repositories inside the console: all of them at /repositories, one at /repositories/OWNER/NAME.
import type { AreaApp, AreaProps } from "@console/contract";
import { runAt } from "@console/jobs";
import { nameOf } from "./client";
import { RepositoryList } from "./List";
import { OneRepository } from "./OneRepository";

export const repositoriesApp: AreaApp = {
  crumbs: (path) => (path ? [{ label: nameOf(path) ?? path }] : []),
  Page: (props: AreaProps) =>
    props.path ? <OneRepository {...props} repository={props.path} /> : <RepositoryList {...props} />,
  work: runAt,
};
