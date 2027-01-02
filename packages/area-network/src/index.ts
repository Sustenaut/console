import type { Area } from "@console/contract";

export const network: Area = {
  key: "network",
  label: "Network",
  about: "What our code is made of, what uses what, and which tests run it.",
  icon: "repositories",
  service: "convergence",
  // The code graph is a JSON file of about a megabyte and grows with each package read.
  answers: 16_000_000,
  actions: [
    {
      id: "network.code",
      title: "Explore what our code uses",
      help: "The packages, their cublets, functions and rules, and the links between them.",
      words: ["cublet", "graph", "uses", "depends", "dependency", "tests", "rules", "pgraph"],
      permissions: [],
      at: { path: "/network" },
    },
  ],
};
