import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { mcpErrorCodes } from "../mcpErrorCodes.ts";
import { holdsAnyTenantPermission } from "../../../shared/access/holdsAnyTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import type { JsonRpcErrorObject } from "../interfaces/JsonRpcErrorObject.ts";
import { measureAuthorization } from "./measureAuthorization.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/**
 * The refusal of a caller `gateway#admitted` denied, chosen by asking
 * SpiceDB once more why: without `mcp-gateway.use` `-31001`
 * naming it, else `-31003`, without reason or scope. The question is
 * timed for the MCP `method` (`measureAuthorization`).
 */
export async function admissionRefusalOf(
  context: Pick<RequestContext, "config" | "platform" | "caller" | "telemetry" | "callerCredentials">,
  method: string,
): Promise<JsonRpcErrorObject> {
  const holdsUse = await measureAuthorization(context.telemetry, method, () =>
    holdsAnyTenantPermission(context, [permissions.use]).then(valueOf),
  );
  if (!holdsUse) {
    return {
      code: mcpErrorCodes.permissionMissing,
      message: `Using the MCP gateway needs the permission ${permissions.use}; an administrator of your organization can give it to you.`,
      data: { reason: "permission_missing", permission: permissions.use },
    };
  }
  return {
    code: mcpErrorCodes.stopped,
    message: "An administrator has stopped your access to the MCP gateway.",
    data: { reason: "stopped" },
  };
}
