// The areas whose pages are drawn here, by key. The others' actions still open today's sites.
import { accessApp } from "@console/area-access/app";
import { approvalsApp } from "@console/area-approvals/app";
import { healthApp } from "@console/area-health/app";
import { jobsApp } from "@console/area-jobs/app";
import { networkApp } from "@console/area-network/app";
import { releasesApp } from "@console/area-releases/app";
import { repositoriesApp } from "@console/area-repositories/app";
import { servicesApp } from "@console/area-services/app";
import type { AreaApp } from "@console/contract";

export const apps: Record<string, AreaApp> = {
  access: accessApp,
  approvals: approvalsApp,
  health: healthApp,
  jobs: jobsApp,
  network: networkApp,
  releases: releasesApp,
  repositories: repositoriesApp,
  services: servicesApp,
};
