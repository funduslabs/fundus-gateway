import { err, type IResult, ok } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { RequestError } from "@fundusstack/server";
import { holdsAllTenantPermissions } from "../../../shared/access/holdsAllTenantPermissions.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";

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

/**
 * Fails with `403` `permission_missing` unless the caller takes part in
 * re-identifications (`canReidentify`), before any re-identification is
 * looked up (policy § 9.8 (7)).
 */
export async function requireReidentificationAccess(
  context: RequestContext,
): Promise<IResult<void, RequestError>> {
  const permitted = await canReidentify(context);
  if (!permitted.isOk) return permitted;
  if (!permitted.value) {
    return err(permissionMissingError([permissions.reidentifyAudit, permissions.readAudit]));
  }
  return ok(undefined);
}
