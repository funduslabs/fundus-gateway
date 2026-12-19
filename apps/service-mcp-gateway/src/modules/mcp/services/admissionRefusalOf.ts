import { type IResult, ok } from "@fundusstack/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { RequestError } from "@fundusstack/server";
import { mcpErrorCodes } from "../../../constants/mcpErrorCodes.ts";
import { holdsAnyTenantPermission } from "../../../services/holdsAnyTenantPermission.ts";
import type { RequestContext } from "../../../interfaces/RequestContext.ts";
import type { JsonRpcErrorObject } from "../../../interfaces/JsonRpcErrorObject.ts";
import { measureAuthorization } from "./measureAuthorization.ts";

/**
 * The refusal of a caller `gateway#admitted` denied, chosen by asking
 * SpiceDB once more why: without `mcp-gateway.use` `-31001`
 * naming it, else `-31003`, without reason or scope. The question is
 * timed for the MCP `method` (`measureAuthorization`).
 */
export async function admissionRefusalOf(
  context: Pick<RequestContext, "config" | "platform" | "caller" | "telemetry" | "callerCredentials">,
  method: string,
): Promise<IResult<JsonRpcErrorObject, RequestError>> {
  const holdsUse = await measureAuthorization(context.telemetry, method, () =>
    holdsAnyTenantPermission(context, [PERMISSIONS.use]),
  );
  if (!holdsUse.isOk) return holdsUse;
  if (!holdsUse.value) {
    return ok({
      code: mcpErrorCodes.permissionMissing,
      message: `Using the MCP gateway needs the permission ${PERMISSIONS.use}; an administrator of your organization can give it to you.`,
      data: { reason: "permission_missing", permission: PERMISSIONS.use },
    });
  }
  return ok({
    code: mcpErrorCodes.stopped,
    message: "An administrator has stopped your access to the MCP gateway.",
    data: { reason: "stopped" },
  });
}
