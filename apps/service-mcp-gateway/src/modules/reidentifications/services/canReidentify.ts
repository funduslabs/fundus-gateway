import { permissions } from "@funduslabs/mcp-gateway-contracts";
import { holdsAllTenantPermissions } from "../../../shared/access/holdsAllTenantPermissions.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";

/**
 * Whether the caller takes part in re-identifications (ADR 0003 §3.2,
 * §3.7): a person acting as themselves, a user without `act`, holding both
 * `mcp_gateway.reidentify_audit` and `mcp_gateway.read_audit`. Anyone else
 * sees no request and cannot tell whether a pseudonym was re-identified.
 */
export async function canReidentify(context: RequestContext): Promise<boolean> {
  return (
    isPerson(context) &&
    holdsAllTenantPermissions(context, [permissions.reidentifyAudit, permissions.readAudit])
  );
}

/** Whether the caller is a user acting as themselves, not a service account or an application (`act`). */
export function isPerson(context: Pick<RequestContext, "caller">): boolean {
  const { caller } = context;
  return caller.principal.type === "user" && caller.actingClientId === undefined;
}
