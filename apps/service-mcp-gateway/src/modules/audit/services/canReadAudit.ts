import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { holdsAnyTenantPermission } from "../../../shared/access/holdsAnyTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";

/**
 * Whether the caller may read and export the audit log:
 * `mcp-gateway.read_audit` only, also for their own records.
 */
export function canReadAudit(context: RequestContext): Promise<IResult<boolean, RequestError>> {
  return holdsAnyTenantPermission(context, [permissions.readAudit]);
}
