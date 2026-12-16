import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { viewDirectory } from "../../../constants/viewDirectory.ts";

/** In tests, a security analyst: reads the log, may re-identify, manages servers, and reads the directory. */
export const auditAnalyst = [
  permissions.readAudit,
  permissions.reidentifyAudit,
  permissions.manageServers,
  viewDirectory,
];
