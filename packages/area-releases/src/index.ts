import type { Area } from "@console/contract";

export const releases: Area = {
  key: "releases",
  label: "Releases",
  about: "Package versions, and what waits to be released.",
  icon: "releases",
  service: "convergence",
  served: ["/releases/return"],
  actions: [
    {
      id: "releases.packages",
      title: "See what waits to be released",
      help: "Every package, its version, the changes that wait, and the wave that would take them.",
      words: ["package", "version", "due", "forecast", "wave"],
      permissions: ["convergence"],
      at: { path: "/releases" },
    },
    {
      id: "releases.next",
      title: "Start the next release wave",
      help: "Releases the packages that nothing else has to go before. A release approver says yes on GitHub.",
      words: ["publish", "cut", "wave", "due"],
      permissions: ["convergence"],
      at: { path: "/releases?job=fleet-run.wave" },
    },
    {
      id: "releases.board",
      title: "See each package's release",
      help: "The version each package is on, and what has merged since.",
      words: ["package", "version", "board"],
      permissions: ["release"],
      at: { site: "release", path: "/" },
    },
  ],
};
