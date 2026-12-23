import type { Area } from "@console/contract";

export const approvals: Area = {
  key: "approvals",
  label: "Approvals",
  about: "Plans and documents waiting for a yes or no.",
  icon: "approvals",
  actions: [
    {
      id: "approvals.review",
      title: "Approve or decline a request",
      help: "You see the exact plan before you decide.",
      words: ["plan", "fulfil", "yes", "no", "gate", "sign off"],
      verb: "Review",
      permissions: ["convergence"],
      at: { site: "convergence", path: "/approvals" },
    },
  ],
  watch: { what: "Requests waiting for a yes or no", action: "approvals.review" },
};
