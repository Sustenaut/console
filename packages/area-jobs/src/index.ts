import type { Area } from "@console/contract";

export const jobs: Area = {
  key: "jobs",
  label: "Jobs",
  about: "Start any job of the platform, and see how each one goes.",
  icon: "maintenance",
  service: "convergence",
  actions: [
    {
      id: "jobs.window",
      title: "Open an admin window",
      help: "Opens the sign-in service's admin tunnel for a set time, then closes it.",
      words: ["tunnel", "keycloak", "auth", "close"],
      permissions: ["convergence"],
      at: { path: "/jobs?tab=start&job=window.open" },
    },
    {
      id: "jobs.freeze",
      title: "Freeze account changes",
      help: "Sign-in keeps working while changes to accounts wait.",
      words: ["lock", "auth", "update", "thaw"],
      permissions: ["convergence"],
      at: { path: "/jobs?tab=start&job=freeze.start" },
    },
    {
      id: "jobs.start",
      title: "Start a job",
      help: "Everything that can be started now: the nightly, a release wave and the rest.",
      words: ["nightly", "bump", "update", "schedule", "security", "fleet run", "wave", "maintenance"],
      permissions: ["convergence"],
      at: { path: "/jobs?tab=start" },
    },
    {
      id: "jobs.runs",
      title: "See how the jobs went",
      help: "What runs now, what failed and what ended, with what you can do about each.",
      words: ["history", "failed", "state", "log"],
      permissions: ["convergence"],
      at: { path: "/jobs?tab=runs" },
    },
  ],
  watch: { what: "Jobs that failed", action: "jobs.runs" },
};
