import type { Area } from "@console/contract";

export const health: Area = {
  key: "health",
  label: "Health",
  about: "What is wrong now, since when, and what brings it back.",
  icon: "health",
  service: "observability",
  actions: [
    {
      id: "health.now",
      title: "See what is wrong",
      help: "Each service with a problem, since when, and what brings it back.",
      words: ["alert", "error", "down", "uptime", "signal", "restore", "incident"],
      permissions: ["observability"],
      at: { path: "/health" },
    },
    {
      id: "health.slas",
      title: "See the SLAs and the outages",
      help: "How soon each service's failure is noticed, whether it answers, and its outages of the last 30 days.",
      words: ["sla", "uptime", "outage", "down", "tier", "availability", "report"],
      permissions: ["observability"],
      at: { path: "/health?tab=slas" },
    },
    {
      id: "health.trends",
      title: "Look for a cause in the trends",
      help: "The last day's calls by plugin, their errors, every sender and the page times.",
      words: ["calls", "latency", "slow", "sender", "graph"],
      permissions: ["observability"],
      at: { site: "observability", path: "/trends/integrations/" },
    },
  ],
  watch: { what: "Services with a problem", action: "health.now" },
};
