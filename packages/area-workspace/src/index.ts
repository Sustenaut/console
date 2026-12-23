import type { Area } from "@console/contract";

export const workspace: Area = {
  key: "workspace",
  label: "Workspace",
  about: "Notebooks, opportunities, reviews, data and plans.",
  icon: "workspace",
  actions: [
    {
      id: "workspace.notebooks",
      title: "Open the notebooks",
      help: "Read and run the team's notebooks.",
      words: ["marimo", "analysis", "cost"],
      permissions: ["notebooks"],
      at: { site: "notebooks", path: "/" },
    },
    {
      id: "workspace.opportunities",
      title: "See the opportunities",
      help: "The team's list of opportunities.",
      words: ["sales", "lead", "tender"],
      permissions: ["opportunity"],
      at: { site: "opportunity", path: "/" },
    },
    {
      id: "workspace.references",
      title: "Review references",
      help: "References waiting for a reader.",
      words: ["source", "citation", "paper"],
      permissions: ["review"],
      at: { site: "review", path: "/" },
    },
    {
      id: "workspace.data",
      title: "Explore the datasets",
      help: "The team's datasets, as tables and charts.",
      words: ["dataset", "table", "chart"],
      permissions: ["data"],
      at: { site: "data", path: "/" },
    },
    {
      id: "workspace.estimate",
      title: "Read the estimate models",
      help: "What a project would cost, and why.",
      words: ["cost", "price", "quote"],
      permissions: ["estimate"],
      at: { site: "estimate", path: "/" },
    },
    {
      id: "workspace.plan",
      title: "Read the business plan",
      help: "The plan, as a site.",
      words: ["strategy", "budget"],
      permissions: ["plan"],
      at: { site: "plan", path: "/" },
    },
  ],
};
