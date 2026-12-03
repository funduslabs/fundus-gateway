import { permissions } from "@funduslabs/mcp-gateway-contracts";
import { holdsAnyTenantPermission } from "../../../shared/access/holdsAnyTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";

/**
 * Whether the caller may read and export the audit log:
 * `mcp_gateway.read_audit` only, also for their own records (ADR 0003 §4,
 * §7).
 */
export function canReadAudit(context: RequestContext): Promise<boolean> {
  return holdsAnyTenantPermission(context, [permissions.readAudit]);
}
