import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import { holdsAnyTenantPermission } from "../../../services/holdsAnyTenantPermission.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";

/**
 * Whether the caller may read and export the audit log:
 * `mcp-gateway.read_audit` only, also for their own records.
 */
export function canReadAudit(context: IRequestContext): Promise<IResult<boolean, RequestError>> {
  return holdsAnyTenantPermission(context, [PERMISSIONS.readAudit]);
}
