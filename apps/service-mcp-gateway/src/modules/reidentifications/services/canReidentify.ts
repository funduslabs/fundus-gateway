import { err, type IResult, ok } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { RequestError } from "@fundusstack/server";
import { holdsAllTenantPermissions } from "../../../shared/access/holdsAllTenantPermissions.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { personRequired } from "../personRequired.ts";

/**
 * Whether the caller takes part in re-identifications: a person, also through a client acting for them, holding both
 * `mcp-gateway.reidentify_audit` and `mcp-gateway.read_audit`. Anyone else
 * sees no request and cannot tell whether a pseudonym was re-identified.
 */
export async function canReidentify(context: RequestContext): Promise<IResult<boolean, RequestError>> {
  if (!isPerson(context)) return ok(false);
  return holdsAllTenantPermissions(context, [permissions.reidentifyAudit, permissions.readAudit]);
}

/** Whether the caller is a user, not a service account; a client acting for a user (`act`) counts as that user. */
export function isPerson(context: Pick<RequestContext, "caller">): boolean {
  // Until FUN-272: people-only permissions in the platform.
  return context.caller.principal.type === "user";
}

/**
 * Fails unless the caller takes part in re-identifications (`canReidentify`),
 * before any re-identification is looked up (policy § 9.8 (7)): a service
 * account with `403` `person_required`, anyone without both permissions with
 * `403` `permission_missing`.
 */
export async function requireReidentificationAccess(
  context: RequestContext,
): Promise<IResult<void, RequestError>> {
  // Until FUN-272: people-only permissions in the platform.
  if (!isPerson(context)) return err(personRequired());
  const permitted = await canReidentify(context);
  if (!permitted.isOk) return permitted;
  if (!permitted.value) {
    return err(permissionMissingError([permissions.reidentifyAudit, permissions.readAudit]));
  }
  return ok(undefined);
}
