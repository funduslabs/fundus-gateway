import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { viewDirectory } from "../../../constants/viewDirectory.ts";

/** Security: reads and re-identifies in the audit log, approves, stops and manages servers. */
export const securityPermissions = [
  permissions.readAudit,
  permissions.reidentifyAudit,
  permissions.approveServers,
  permissions.useKillSwitch,
  permissions.manageServers,
  viewDirectory,
];
