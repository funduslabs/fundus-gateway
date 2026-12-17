import {
  permissions as gatewayPermissions,
  spiceDbPermissionNameOf,
} from "@fundusstack/mcp-gateway-contracts";
import type { RequestContext } from "../interfaces/RequestContext.ts";
import { valueOf } from "../results/valueOf.ts";
import { callerPlatformClientOf } from "../clients/platform/callerPlatformClientOf.ts";

/**
 * Whether the caller holds `mcp-gateway.use`, the `x-fundus-permission` of
 * the operation, and at least one of the tenant-wide permissions given,
 * which the operation requires as well; asked of SpiceDB in one batch
 * through the platform's authorisation API as
 * `tenant:<tenantId>#mcp_gateway_<verb>_<noun>`, fully consistent.
 */
export async function holdsUseAndAnyTenantPermission(
  context: Pick<RequestContext, "config" | "platform" | "caller" | "callerCredentials">,
  permissions: readonly string[],
): Promise<boolean> {
  const resource = `tenant:${context.caller.tenantId}`;
  const allowed = await callerPlatformClientOf(context).authz.evaluate({
    checks: [gatewayPermissions.use, ...permissions].map((permission) => ({
      resource,
      permission: spiceDbPermissionNameOf(permission),
    })),
    consistency: { kind: "full" },
  });
  const [use, ...any] = valueOf(allowed);
  return use === true && any.includes(true);
}
