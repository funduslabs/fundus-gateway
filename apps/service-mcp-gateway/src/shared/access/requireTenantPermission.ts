import { FundusError } from "@funduslabs/core";
import type { RequestContext } from "../interfaces/RequestContext.ts";
import { callerPlatformClientOf } from "../clients/platform/callerPlatformClientOf.ts";

/**
 * Fails with `403` `permission_missing` unless the caller holds a
 * tenant-wide permission of the gateway (`mcp_gateway.manage_servers`),
 * asked of SpiceDB through the platform's authorisation API as
 * `tenant:<tenantId>#mcp_gateway_manage_servers` (ADR 0001 §1), fully
 * consistent. Nothing is
 * hidden by a tenant-wide permission, so the answer is `403`, not `404`.
 */
export async function requireTenantPermission(
  context: Pick<RequestContext, "config" | "caller">,
  permission: string,
): Promise<void> {
  const allowed = await callerPlatformClientOf(context).authz.check({
    resource: `tenant:${context.caller.tenantId}`,
    permission: permission.replaceAll(".", "_"),
    // Fully consistent: a permission revoked a moment ago must not let a state change through (G-0011 §7.4.9).
    consistency: { kind: "full" },
  });
  if (!allowed) {
    throw new FundusError("permission_missing", `The permission ${permission} is missing.`, { status: 403 });
  }
}
