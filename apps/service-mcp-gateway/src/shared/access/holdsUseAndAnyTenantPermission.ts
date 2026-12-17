import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import {
  permissions as gatewayPermissions,
  spiceDbPermissionNameOf,
} from "@fundusstack/mcp-gateway-contracts";
import { requestErrorOfStack } from "../results/requestErrorOfStack.ts";
import type { RequestContext } from "../interfaces/RequestContext.ts";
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
): Promise<IResult<boolean, RequestError>> {
  const resource = `tenant:${context.caller.tenantId}`;
  const allowed = await callerPlatformClientOf(context).authz.evaluate({
    checks: [gatewayPermissions.use, ...permissions].map((permission) => ({
      resource,
      permission: spiceDbPermissionNameOf(permission),
    })),
    consistency: { kind: "full" },
  });
  if (!allowed.isOk) return err(requestErrorOfStack(allowed.error));
  const [use, ...any] = allowed.value;
  return ok(use === true && any.includes(true));
}
