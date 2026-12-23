import type { Area } from "@console/contract";

export const access: Area = {
  key: "access",
  label: "Access",
  about: "Who is on the team, and what they may do.",
  icon: "access",
  actions: [
    {
      id: "access.team",
      title: "See the team and their roles",
      help: "Everyone on the team, and the roles each person holds.",
      words: ["people", "permission", "set", "me", "my roles"],
      verb: "Look",
      permissions: [],
      at: { site: "convergence", path: "/access" },
    },
    {
      id: "access.invite",
      title: "Invite someone",
      help: "Sends an invitation and puts them in a role.",
      words: ["add", "person", "user", "member"],
      verb: "Invite",
      permissions: ["access-proposer"],
      at: { site: "convergence", path: "/access?tab=danger&action=invite" },
    },
  ],
};
