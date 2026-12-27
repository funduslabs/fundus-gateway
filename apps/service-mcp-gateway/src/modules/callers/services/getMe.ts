import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { callerResourceOf } from "./callerResourceOf.ts";

/**
 * `getMe`: the caller of the request as the gateway sees it, taken only
 * from the verified platform JWT. It reveals nothing beyond what the
 * caller's own token says, so it needs no permission besides
 * `mcp-gateway.use` (`403`). Never cached: the answer belongs to one
 * caller's credential.
 *
 * @param context - The request, with the verified caller whose permission is checked.
 * @returns The `200` result with the caller's resource and `Cache-Control: no-store`, or the `403` error.
 */
export async function getMe(
  context: Pick<IRequestContext, "config" | "platform" | "caller" | "callerCredentials">,
): Promise<IResult<IOperationResult, IRequestError>> {
  const permitted = await requireTenantPermission(context, PERMISSIONS.use);
  if (!permitted.isOk) return permitted;
  return ok({
    ...createResourceResult({ status: 200, resource: callerResourceOf(context.caller) }),
    headers: { "Cache-Control": "no-store" },
  });
}
