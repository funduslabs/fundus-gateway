import { type IResult, ok } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { callerResourceOf } from "../mappers/callerResourceOf.ts";

/**
 * `getMe`: the caller of the request as the gateway sees it, taken only
 * from the verified platform JWT. It reveals nothing beyond what the
 * caller's own token says, so it needs no permission besides
 * `mcp-gateway.use` (`403`). Never cached: the answer belongs to one
 * caller's credential.
 */
export async function getMe(
  context: Pick<RequestContext, "config" | "platform" | "caller" | "callerCredentials">,
): Promise<IResult<OperationResult, RequestError>> {
  const permitted = await requireTenantPermission(context, permissions.use);
  if (!permitted.isOk) return permitted;
  return ok({
    ...createResourceResult({ status: 200, resource: callerResourceOf(context.caller) }),
    headers: { "Cache-Control": "no-store" },
  });
}
