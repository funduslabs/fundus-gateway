import type { GatewayFixtures } from "../interfaces/GatewayFixtures.ts";
import { gatewayFixtures } from "./gatewayFixtures.ts";

/** A tenant that registered nothing yet. */
export const emptyGatewayFixtures: GatewayFixtures = {
  ...gatewayFixtures,
  servers: [],
  tools: [],
  virtualServers: [],
  approvals: [],
  permissions: [],
  killSwitches: [],
  recommendations: {},
  wouldBeDenials: {
    groupBy: "tool",
    calls: 0,
    people: 0,
    tools: 0,
    servers: 0,
    hasMoreGroups: false,
    groups: [],
  },
  connections: [],
  catalog: [],
  auditRecords: [],
  reidentifications: [],
  settings: { isSecondApproverRequired: false, serverApprovers: "none" },
  settingChanges: [],
};
