// The areas whose pages are drawn here, by key. The others' actions still open today's sites.
import { accessApp } from "@console/area-access/app";
import { jobsApp } from "@console/area-jobs/app";
import type { AreaApp } from "@console/contract";

export const apps: Record<string, AreaApp> = { access: accessApp, jobs: jobsApp };
