// What the access pages ask the engine, as paths below its /console/access.
import type { Service } from "@console/contract";
import type { AccessClient } from "./types";

export function clientOf({ get, post }: Service): AccessClient {
  return {
    team: () => get(""),
    person: (slug) => get(`/${slug}`),
    people: (query) => get(`/people${query && `?${query}`}`),
    log: (slug) => get(`/${slug}/log`),
    change: (body) => post("/changes", body),
    changeState: (id) => get(`/changes/${id}`),
    cancel: (id) => post(`/changes/${id}/cancel`, {}),
    remove: (address) => post("/removals", { address, confirm: address }),
    restore: (address) => post("/restorations", { address, confirm: address }),
    resend: (address) => post("/resends", { address }),
  };
}
