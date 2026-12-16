import { permissions } from "@fundusstack/mcp-gateway-contracts";

/** A platform team member who may also approve. */
export const managingApprover = [permissions.manageServers, permissions.approveServers];
