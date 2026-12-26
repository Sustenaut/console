import type { Area } from "@console/contract";

export const approvals: Area = {
  key: "approvals",
  label: "Approvals",
  about: "Plans and documents waiting for a yes or no.",
  icon: "approvals",
  service: "convergence",
  actions: [
    {
      id: "approvals.review",
      title: "Approve or decline a request",
      help: "You see the exact plan before you decide.",
      words: ["plan", "heal", "fulfil", "yes", "no", "gate", "sign off", "wave"],
      permissions: ["convergence"],
      at: { path: "/approvals" },
    },
  ],
  watch: { what: "Requests waiting for a yes or no", action: "approvals.review" },
};
