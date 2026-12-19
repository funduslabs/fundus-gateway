import { type IResult } from "@fundusstack/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { RequestError } from "@fundusstack/server";
import { holdsAllTenantPermissions } from "../../../services/holdsAllTenantPermissions.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";

/**
 * Whether the caller takes part in re-identifications: whoever holds both
 * `mcp-gateway.reidentify_audit` and `mcp-gateway.read_audit`, also through a
 * client acting for them. Only people hold `reidentify_audit`, which the
 * platform enforces, so no service account takes part. Anyone else sees no
 * request and cannot tell whether a pseudonym was re-identified.
 */
export async function canReidentify(context: IRequestContext): Promise<IResult<boolean, RequestError>> {
  return holdsAllTenantPermissions(context, [PERMISSIONS.reidentifyAudit, PERMISSIONS.readAudit]);
}
