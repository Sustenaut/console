import type { Area } from "@console/contract";

export const services: Area = {
  key: "services",
  label: "Services",
  about: "What each service needs, and whether it has it.",
  icon: "services",
  service: "convergence",
  actions: [
    {
      id: "services.needs",
      title: "See what a service needs",
      help: "Every service, its needs and what the last look found.",
      words: ["walk", "drift", "state", "secret", "database"],
      permissions: ["convergence"],
      at: { path: "/services" },
    },
    {
      id: "services.run",
      title: "Check or heal a service",
      help: "Choose a service, look at its needs now, and make what is missing.",
      words: ["fulfil", "walk", "fix", "repair", "missing", "drift"],
      permissions: ["convergence"],
      at: { path: "/services?show=wanting" },
    },
  ],
  watch: { what: "Services with needs that are not ready", action: "services.run" },
};
