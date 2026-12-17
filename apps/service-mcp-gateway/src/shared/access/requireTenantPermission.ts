import { spiceDbPermissionNameOf } from "@fundusstack/mcp-gateway-contracts";
import { FundusError } from "@fundusstack/core";
import type { RequestContext } from "../interfaces/RequestContext.ts";
import { callerPlatformClientOf } from "../clients/platform/callerPlatformClientOf.ts";
import { valueOf } from "../results/valueOf.ts";

/**
 * Fails with `403` `permission_missing` unless the caller holds a
 * tenant-wide permission of the gateway (`mcp-gateway.manage_servers`),
 * asked of SpiceDB through the platform's authorisation API as
 * `tenant:<tenantId>#mcp_gateway_manage_servers`, fully
 * consistent. Nothing is
 * hidden by a tenant-wide permission, so the answer is `403`, not `404`.
 */
export async function requireTenantPermission(
  context: Pick<RequestContext, "config" | "platform" | "caller" | "callerCredentials">,
  permission: string,
): Promise<void> {
  const allowed = valueOf(
    await callerPlatformClientOf(context).authz.check({
      resource: `tenant:${context.caller.tenantId}`,
      permission: spiceDbPermissionNameOf(permission),
      // Fully consistent: a permission revoked a moment ago must not let a state change through.
      consistency: { kind: "full" },
    }),
  );
  if (!allowed) {
    throw new FundusError("permission_missing", `The permission ${permission} is missing.`, { status: 403 });
  }
}
