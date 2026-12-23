import type { Area } from "@console/contract";

export const repositories: Area = {
  key: "repositories",
  label: "Repositories",
  about: "The rules and protection each repository has.",
  icon: "repositories",
  actions: [
    {
      id: "repositories.state",
      title: "See or change a repository's protection",
      help: "What is on for each repository. A controller can turn more on.",
      words: ["protect", "rules", "ruleset", "secret scanning", "govern"],
      verb: "Look",
      permissions: ["release"],
      at: { site: "release", path: "/state" },
    },
    {
      id: "repositories.history",
      title: "See or undo a past change",
      help: "Every change to the repositories' state. A controller can go back to an earlier one.",
      words: ["revert", "undo", "log"],
      verb: "Look",
      permissions: ["release"],
      at: { site: "release", path: "/history" },
    },
  ],
};
