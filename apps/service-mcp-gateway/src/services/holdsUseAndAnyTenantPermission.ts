import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import {
  PERMISSIONS as gatewayPermissions,
  spiceDbPermissionNameOf,
} from "@fundusstack/mcp-gateway-contracts";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";
import type { IRequestContext } from "../interfaces/IRequestContext.ts";
import { callerPlatformClientOf } from "./callerPlatformClientOf.ts";

/**
 * Whether the caller holds `mcp-gateway.use`, the `x-fundus-permission` of
 * the operation, and at least one of the tenant-wide permissions given,
 * which the operation requires as well; asked of SpiceDB in one batch
 * through the platform's authorisation API as
 * `tenant:<tenantId>#mcp_gateway_<verb>_<noun>`, fully consistent.
 *
 * @param context - The caller, the platform's access and the credentials that act for the caller.
 * @param permissions - The tenant-wide permissions of which one is required besides `mcp-gateway.use`.
 * @returns Whether `mcp-gateway.use` and at least one of them are held, or the error of a failed check.
 */
export async function holdsUseAndAnyTenantPermission(
  context: Pick<IRequestContext, "config" | "platform" | "caller" | "callerCredentials">,
  permissions: readonly string[],
): Promise<IResult<boolean, IRequestError>> {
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
