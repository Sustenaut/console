import type { Area } from "@console/contract";

export const maintenance: Area = {
  key: "maintenance",
  label: "Maintenance",
  about: "Fleet runs, freezes and admin windows.",
  icon: "maintenance",
  actions: [
    {
      id: "maintenance.window",
      title: "Open an admin window",
      help: "Opens the sign-in service's admin tunnel for a set time, then closes it.",
      words: ["tunnel", "keycloak", "auth", "close"],
      verb: "Open",
      permissions: ["convergence"],
      at: { site: "convergence", path: "/freezes" },
    },
    {
      id: "maintenance.freeze",
      title: "Freeze account changes",
      help: "Sign-in keeps working while changes to accounts wait.",
      words: ["lock", "auth", "update", "thaw"],
      verb: "Freeze",
      permissions: ["convergence"],
      at: { site: "convergence", path: "/freezes" },
    },
    {
      id: "maintenance.fleet",
      title: "See or start a fleet run",
      help: "The nightly and the other scheduled runs, and Run now.",
      words: ["nightly", "bump", "update", "schedule", "security"],
      verb: "Look",
      permissions: ["convergence"],
      at: { site: "convergence", path: "/fleet-runs" },
    },
  ],
  watch: { what: "Fleet runs that failed", action: "maintenance.fleet" },
};
