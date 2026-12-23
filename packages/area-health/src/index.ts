import type { Area } from "@console/contract";

export const health: Area = {
  key: "health",
  label: "Health",
  about: "Signals, trends and uptime.",
  icon: "health",
  actions: [
    {
      id: "health.signals",
      title: "See open signals",
      help: "What is wrong now, since when, and the evidence.",
      words: ["alert", "error", "trend", "uptime", "calls"],
      verb: "Look",
      permissions: ["observability"],
      at: { site: "observability", path: "/" },
    },
  ],
  watch: { what: "Signals that are open", action: "health.signals" },
};
