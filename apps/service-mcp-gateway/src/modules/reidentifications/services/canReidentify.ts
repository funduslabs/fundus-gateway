import { type IResult } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { holdsAllTenantPermissions } from "../../../services/holdsAllTenantPermissions.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";

/**
 * Whether the caller takes part in re-identifications: whoever holds both
 * `mcp-gateway.reidentify_audit` and `mcp-gateway.read_audit`, also through a
 * client acting for them. Only people hold `reidentify_audit`, which the
 * platform enforces, so no service account takes part. Anyone else sees no
 * request and cannot tell whether a pseudonym was re-identified.
 *
 * @param context - The request's context, whose caller is asked about.
 * @returns Whether the caller holds both permissions, or the error of a failed check.
 */
export async function canReidentify(context: IRequestContext): Promise<IResult<boolean, IRequestError>> {
  return holdsAllTenantPermissions(context, [PERMISSIONS.reidentifyAudit, PERMISSIONS.readAudit]);
}
