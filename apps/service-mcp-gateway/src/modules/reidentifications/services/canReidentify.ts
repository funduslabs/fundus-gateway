import { type IResult } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { RequestError } from "@fundusstack/server";
import { holdsAllTenantPermissions } from "../../../services/holdsAllTenantPermissions.ts";
import type { RequestContext } from "../../../interfaces/RequestContext.ts";

/**
 * Whether the caller takes part in re-identifications: whoever holds both
 * `mcp-gateway.reidentify_audit` and `mcp-gateway.read_audit`, also through a
 * client acting for them. Only people hold `reidentify_audit`, which the
 * platform enforces, so no service account takes part. Anyone else sees no
 * request and cannot tell whether a pseudonym was re-identified.
 */
export async function canReidentify(context: RequestContext): Promise<IResult<boolean, RequestError>> {
  return holdsAllTenantPermissions(context, [permissions.reidentifyAudit, permissions.readAudit]);
}
