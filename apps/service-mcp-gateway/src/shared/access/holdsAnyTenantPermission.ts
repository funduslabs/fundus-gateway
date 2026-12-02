import type { RequestContext } from "../interfaces/RequestContext.ts";
import { callerPlatformClientOf } from "../clients/platform/callerPlatformClientOf.ts";

/**
 * Whether the caller holds at least one of the gateway's tenant-wide
 * permissions (`mcp_gateway.manage_servers`, …), asked of SpiceDB in one
 * batch through the platform's authorisation API as
 * `tenant:<tenantId>#mcp_gateway_<verb>_<noun>` (ADR 0001 §1), fully
 * consistent, so a permission revoked a moment ago no longer reads.
 */
export async function holdsAnyTenantPermission(
  context: Pick<RequestContext, "config" | "caller">,
  permissions: readonly string[],
): Promise<boolean> {
  const resource = `tenant:${context.caller.tenantId}`;
  const allowed = await callerPlatformClientOf(context).authz.evaluate({
    checks: permissions.map((permission) => ({ resource, permission: permission.replaceAll(".", "_") })),
    consistency: { kind: "full" },
  });
  return allowed.includes(true);
}
