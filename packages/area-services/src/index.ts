import type { Area } from "@console/contract";

export const services: Area = {
  key: "services",
  label: "Services",
  about: "What each service needs, and whether it has it.",
  icon: "services",
  actions: [
    {
      id: "services.needs",
      title: "Check what a service needs",
      help: "Every service, its needs and what the last walk found.",
      words: ["walk", "drift", "state"],
      verb: "Look",
      permissions: ["convergence"],
      at: { site: "convergence", path: "/" },
    },
    {
      id: "services.run",
      title: "Start a run",
      help: "Choose a service, and check or fulfil its needs.",
      words: ["fulfil", "deploy", "walk"],
      verb: "Start",
      permissions: ["convergence"],
      at: { site: "convergence", path: "/runs/new" },
    },
  ],
};
