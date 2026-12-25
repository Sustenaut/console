import type { Area } from "@console/contract";

export const maintenance: Area = {
  key: "maintenance",
  label: "Maintenance",
  about: "Fleet runs, freezes and admin windows.",
  icon: "maintenance",
  service: "convergence",
  actions: [
    {
      id: "maintenance.window",
      title: "Open an admin window",
      help: "Opens the sign-in service's admin tunnel for a set time, then closes it.",
      words: ["tunnel", "keycloak", "auth", "close"],
      permissions: ["convergence"],
      at: { path: "/maintenance?tab=danger&action=window" },
    },
    {
      id: "maintenance.freeze",
      title: "Freeze account changes",
      help: "Sign-in keeps working while changes to accounts wait.",
      words: ["lock", "auth", "update", "thaw"],
      permissions: ["convergence"],
      at: { path: "/maintenance?tab=danger&action=freeze" },
    },
    {
      id: "maintenance.fleet",
      title: "See or start a fleet run",
      help: "The nightly and the other scheduled runs, and Run now.",
      words: ["nightly", "bump", "update", "schedule", "security"],
      permissions: ["convergence"],
      at: { path: "/maintenance?tab=runs" },
    },
  ],
  watch: { what: "Fleet runs that failed", action: "maintenance.fleet" },
};
