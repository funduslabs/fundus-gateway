import { spiceDbPermissionNameOf } from "@fundusstack/mcp-gateway-contracts";
import type { RequestContext } from "../interfaces/RequestContext.ts";
import { valueOf } from "../results/valueOf.ts";
import { callerPlatformClientOf } from "../clients/platform/callerPlatformClientOf.ts";

/**
 * Whether the caller holds every one of the gateway's tenant-wide
 * permissions given, asked of SpiceDB in one batch through the platform's
 * authorisation API as `tenant:<tenantId>#mcp_gateway_<verb>_<noun>`, fully consistent, so a permission revoked a moment ago no
 * longer reads.
 */
export async function holdsAllTenantPermissions(
  context: Pick<RequestContext, "config" | "platform" | "caller" | "callerCredentials">,
  permissions: readonly string[],
): Promise<boolean> {
  const resource = `tenant:${context.caller.tenantId}`;
  const allowed = valueOf(
    await callerPlatformClientOf(context).authz.evaluate({
      checks: permissions.map((permission) => ({
        resource,
        permission: spiceDbPermissionNameOf(permission),
      })),
      consistency: { kind: "full" },
    }),
  );
  return allowed.length === permissions.length && allowed.every((value) => value);
}
