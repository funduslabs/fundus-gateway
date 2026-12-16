import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { viewDirectory } from "../../../constants/viewDirectory.ts";

/** In tests, the second person: may read the log and re-identify, nothing else. */
export const auditDataProtection = [permissions.readAudit, permissions.reidentifyAudit, viewDirectory];
