import type { Area } from "@console/contract";

export const releases: Area = {
  key: "releases",
  label: "Releases",
  about: "Package versions, and what waits to be released.",
  icon: "releases",
  actions: [
    {
      id: "releases.board",
      title: "See each package's release",
      help: "The version each package is on, and what has merged since.",
      words: ["package", "version", "board"],
      verb: "Look",
      permissions: ["release"],
      at: { site: "release", path: "/" },
    },
  ],
};
