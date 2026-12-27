import { PERMISSIONS, type ITourStep } from "@fundusstack/gateway-sdk/contracts";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import type { ITourPage } from "../interfaces/ITourPage.ts";

/** The page each step of the tour is about. A step is left out for whoever lacks one of its permissions. */
export const TOUR_PAGES: Readonly<Record<ITourStep, ITourPage>> = {
  overview: { area: consoleAreas.overview, permissions: [] },
  servers: { area: consoleAreas.servers, permissions: [PERMISSIONS.manageServers] },
  approvals: { area: consoleAreas.approvals, permissions: [PERMISSIONS.approveServers] },
  bundles: { area: consoleAreas.virtualServers, permissions: [PERMISSIONS.manageServers] },
  access: { area: consoleAreas.access, permissions: [PERMISSIONS.manageServers] },
  blocked: {
    area: consoleAreas.servers,
    search: { status: "blocked" },
    permissions: [PERMISSIONS.manageServers],
  },
  stopped: { area: consoleAreas.killSwitches, permissions: [PERMISSIONS.useKillSwitch] },
  observed: { area: consoleAreas.access, permissions: [PERMISSIONS.manageServers] },
  pseudonyms: { area: consoleAreas.audit, permissions: [PERMISSIONS.readAudit] },
  denied: { area: consoleAreas.audit, search: { decision: "denied" }, permissions: [PERMISSIONS.readAudit] },
  reidentifications: {
    area: consoleAreas.audit,
    segment: "reidentifications",
    permissions: [PERMISSIONS.readAudit, PERMISSIONS.reidentifyAudit],
  },
  call: { area: consoleAreas.catalog, permissions: [] },
  proof: { area: consoleAreas.audit, permissions: [PERMISSIONS.readAudit] },
};
