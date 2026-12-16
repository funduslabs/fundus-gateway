import { objectPermissions, schemaTypes } from "@fundusstack/mcp-gateway-authz";
import { mcpErrorCodes } from "../mcpErrorCodes.ts";
import { callerPlatformClientOf } from "../../../shared/clients/platform/callerPlatformClientOf.ts";
import type { CallableTool } from "../interfaces/CallableTool.ts";
import type { JsonRpcErrorObject } from "../interfaces/JsonRpcErrorObject.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";
import { isToolStopped, toolStopped } from "../mappers/toolRefusalOf.ts";
import { admitCaller } from "./admitCaller.ts";
import { measureAuthorization } from "./measureAuthorization.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/**
 * The second look before a tool's outcome is passed on,
 * in SpiceDB and decided as `authorizeToolCall` decides a call: one
 * evaluation of `tool#admit` and `tool#call` for the caller, fully
 * consistent and uncached; the outcome passes when both hold, or when
 * `admit` holds and PostgreSQL has the server in observe mode now (`tool`,
 * read again after the call). So a kill switch, a revoked grant or a
 * stopped person that took effect while the call ran withholds the outcome.
 * `undefined` when it passes; otherwise the refusal, which PostgreSQL only
 * explains: a tool it holds as stopped is `-31003` (`toolStopped`), a
 * caller no longer admitted gets the refusal of their admission, anyone
 * else `-31001`.
 */
export async function readmissionRefusalOf(
  context: McpRequestContext,
  tool: CallableTool,
): Promise<JsonRpcErrorObject | undefined> {
  const { method } = context.message;
  const resource = `${schemaTypes.tool}:${tool.toolId}`;
  const [admit, call] = await measureAuthorization(context.telemetry, method, async () =>
    valueOf(
      await callerPlatformClientOf(context).authz.evaluate({
        checks: [
          { resource, permission: "admit" },
          { resource, permission: "call" },
        ],
        consistency: { kind: "full" },
      }),
    ),
  );
  if (admit === true && (call === true || tool.serverObserved)) return undefined;
  if (isToolStopped(tool)) return toolStopped;
  const admission = await admitCaller(context, method);
  if (admission !== undefined) return admission;
  return {
    code: mcpErrorCodes.permissionMissing,
    message: `The permission ${objectPermissions.toolCall} was withdrawn while the call ran.`,
    data: { reason: "permission_missing", permission: objectPermissions.toolCall },
  };
}
