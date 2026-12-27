import type { Area } from "@console/contract";

export const repositories: Area = {
  key: "repositories",
  label: "Repositories",
  about: "The grades and settings of each repository, and what the nightly did there.",
  icon: "repositories",
  service: "convergence",
  actions: [
    {
      id: "repositories.all",
      title: "Find a repository",
      help: "Every repository by project, what is switched on for it, and what changed that.",
      words: ["project", "settings", "protect", "nightly", "search"],
      permissions: ["convergence"],
      at: { path: "/repositories" },
    },
    {
      id: "repositories.state",
      title: "See or change a repository's protection",
      help: "What is on for each repository. A controller can turn more on.",
      words: ["protect", "rules", "ruleset", "secret scanning", "govern"],
      permissions: ["release"],
      at: { site: "release", path: "/state" },
    },
    {
      id: "repositories.history",
      title: "See or undo a past change",
      help: "Every change to the repositories' state. A controller can go back to an earlier one.",
      words: ["revert", "undo", "log"],
      permissions: ["release"],
      at: { site: "release", path: "/history" },
    },
  ],
};
