// Maintenance inside the console: one page, at /maintenance.
import type { AreaApp } from "@console/contract";
import { MaintenancePage } from "./Page";

export const maintenanceApp: AreaApp = { crumbs: () => [], Page: MaintenancePage, work: "/maintenance?tab=state" };
