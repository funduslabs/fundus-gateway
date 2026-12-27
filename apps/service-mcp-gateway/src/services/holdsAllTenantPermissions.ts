import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { spiceDbPermissionNameOf } from "@fundusstack/mcp-gateway-contracts";
import { requestErrorOfStack } from "../errors/requestErrorOfStack.ts";
import type { IRequestContext } from "../interfaces/IRequestContext.ts";
import { callerPlatformClientOf } from "./callerPlatformClientOf.ts";

/**
 * Whether the caller holds every one of the gateway's tenant-wide
 * permissions given, asked of SpiceDB in one batch through the platform's
 * authorisation API as `tenant:<tenantId>#mcp_gateway_<verb>_<noun>`, fully consistent, so a permission revoked a moment ago no
 * longer reads.
 *
 * @param context - The caller, the platform's access and the credentials that act for the caller.
 * @param permissions - The gateway permissions to check, such as `mcp-gateway.manage_servers`.
 * @returns Whether every permission is held, or the error of a failed check.
 */
export async function holdsAllTenantPermissions(
  context: Pick<IRequestContext, "config" | "platform" | "caller" | "callerCredentials">,
  permissions: readonly string[],
): Promise<IResult<boolean, IRequestError>> {
  const resource = `tenant:${context.caller.tenantId}`;
  const allowed = await callerPlatformClientOf(context).authz.evaluate({
    checks: permissions.map((permission) => ({
      resource,
      permission: spiceDbPermissionNameOf(permission),
    })),
    consistency: { kind: "full" },
  });
  if (!allowed.isOk) return err(requestErrorOfStack(allowed.error));
  return ok(allowed.value.length === permissions.length && allowed.value.every((value) => value));
}
