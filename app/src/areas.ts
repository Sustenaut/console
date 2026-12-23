// The areas in this build, in the sidebar's order. An instance shows those it has sites for.
import { access } from "@console/area-access";
import { approvals } from "@console/area-approvals";
import { health } from "@console/area-health";
import { maintenance } from "@console/area-maintenance";
import { releases } from "@console/area-releases";
import { repositories } from "@console/area-repositories";
import { services } from "@console/area-services";
import { workspace } from "@console/area-workspace";
import type { Area } from "@console/contract";

export const areas: Area[] = [approvals, services, releases, repositories, health, maintenance, access, workspace];
