// Services inside the console: all of them at /services, one at /services/OWNER/NAME, and what an
// earlier look at it found at /services/OWNER/NAME/walks/HASH.
import type { AreaApp, AreaProps } from "@console/contract";
import { runAt } from "@console/jobs";
import { pageOf } from "./client";
import { ServiceList } from "./List";
import { EarlierLook, OneService } from "./OneService";

const parts = (path: string) => {
  const [owner, name, , hash] = path.split("/");
  return { repository: `${owner}/${name}`, name, hash };
};

export const servicesApp: AreaApp = {
  crumbs: (path) => {
    const { repository, name, hash } = parts(path);
    if (!path) return [];
    return hash ? [{ label: name, href: pageOf(repository) }, { label: "An earlier look" }] : [{ label: name }];
  },
  Page: (props: AreaProps) => {
    const { repository, hash } = parts(props.path);
    if (!props.path) return <ServiceList {...props} />;
    return hash ? (
      <EarlierLook {...props} repository={repository} hash={hash} />
    ) : (
      <OneService {...props} repository={repository} />
    );
  },
  work: runAt,
};
