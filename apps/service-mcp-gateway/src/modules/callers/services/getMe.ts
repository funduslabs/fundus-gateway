import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult } from "@fundusstack/server";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";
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
): Promise<OperationResult> {
  valueOf(await requireTenantPermission(context, permissions.use));
  return {
    ...createResourceResult({ status: 200, resource: callerResourceOf(context.caller) }),
    headers: { "Cache-Control": "no-store" },
  };
}
