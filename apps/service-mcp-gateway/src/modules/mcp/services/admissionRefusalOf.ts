import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import { holdsAnyTenantPermission } from "../../../services/holdsAnyTenantPermission.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";
import { measureAuthorization } from "./measureAuthorization.ts";

/**
 * The refusal of a caller `gateway#admitted` denied, chosen by asking
 * SpiceDB once more why: without `mcp-gateway.use` `-31001`
 * naming it, else `-31003`, without reason or scope. The question is
 * timed for the MCP `method` (`measureAuthorization`).
 *
 * @param context - The parts of the request's context that ask SpiceDB for the caller and time the question.
 * @param method - The MCP method the question is timed for.
 * @returns The JSON-RPC error `-31001` or `-31003`, or an error when SpiceDB could not be asked.
 */
export async function admissionRefusalOf(
  context: Pick<IRequestContext, "config" | "platform" | "caller" | "telemetry" | "callerCredentials">,
  method: string,
): Promise<IResult<IJsonRpcErrorObject, IRequestError>> {
  const holdsUse = await measureAuthorization(context.telemetry, method, () =>
    holdsAnyTenantPermission(context, [PERMISSIONS.use]),
  );
  if (!holdsUse.isOk) return holdsUse;
  if (!holdsUse.value) {
    return ok({
      code: MCP_ERROR_CODES.permissionMissing,
      message: `Using the MCP gateway needs the permission ${PERMISSIONS.use}; an administrator of your organization can give it to you.`,
      data: { reason: "permission_missing", permission: PERMISSIONS.use },
    });
  }
  return ok({
    code: MCP_ERROR_CODES.stopped,
    message: "An administrator has stopped your access to the MCP gateway.",
    data: { reason: "stopped" },
  });
}
