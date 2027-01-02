// What the Network pages ask the engine, below its /console/network.
import type { Service } from "@console/contract";

/** The code level: pgraph's graph file and kinds file, and the commit of cubletgraph-data they are at. */
export type Code = { graph: unknown; kinds: unknown; commit: string };

export const clientOf = ({ get }: Service) => ({ code: () => get<Code>("/code") });
