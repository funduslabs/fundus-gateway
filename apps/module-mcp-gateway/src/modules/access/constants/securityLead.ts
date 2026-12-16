import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { viewDirectory } from "../../../constants/viewDirectory.ts";

/** A security lead in the tests: manages access, approves, reads the audit log, stops, and reads the directory. */
export const securityLead = [
  permissions.manageServers,
  permissions.approveServers,
  permissions.readAudit,
  permissions.useKillSwitch,
  viewDirectory,
];
