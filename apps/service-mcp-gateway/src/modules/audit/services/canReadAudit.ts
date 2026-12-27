import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import { holdsAnyTenantPermission } from "../../../services/holdsAnyTenantPermission.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";

/**
 * Whether the caller may read and export the audit log:
 * `mcp-gateway.read_audit` only, also for their own records.
 *
 * @param context - The request's context, whose caller is asked about.
 * @returns Whether the caller holds the permission, or the error of a failed check.
 */
export function canReadAudit(context: IRequestContext): Promise<IResult<boolean, IRequestError>> {
  return holdsAnyTenantPermission(context, [PERMISSIONS.readAudit]);
}
