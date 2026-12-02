import { createResourceResult, type OperationResult } from "@funduslabs/server";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { callerResourceOf } from "../mappers/callerResourceOf.ts";

/**
 * `getMe`: the caller of the request as the gateway sees it, taken only
 * from the verified platform JWT. It reveals nothing beyond what the
 * caller's own token says, so it needs no permission besides
 * `mcp_gateway.use`, which the platform proxy checks. Never cached: the
 * answer belongs to one caller's credential.
 */
export function getMe(context: Pick<RequestContext, "caller">): OperationResult {
  return {
    ...createResourceResult({ status: 200, resource: callerResourceOf(context.caller) }),
    headers: { "Cache-Control": "no-store" },
  };
}
