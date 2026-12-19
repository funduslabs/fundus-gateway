import { err, type IResult, ok } from "@fundusstack/core";
import { OBJECT_PERMISSIONS, SCHEMA_TYPES } from "@fundusstack/mcp-gateway-authz";
import type { RequestError } from "@fundusstack/server";
import { mcpErrorCodes } from "../../../constants/mcpErrorCodes.ts";
import { callerPlatformClientOf } from "../../../services/callerPlatformClientOf.ts";
import type { CallableTool } from "../interfaces/CallableTool.ts";
import type { JsonRpcErrorObject } from "../../../interfaces/JsonRpcErrorObject.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";
import { isToolStopped } from "./isToolStopped.ts";
import { toolStopped } from "./toolStopped.ts";
import { admitCaller } from "./admitCaller.ts";
import { measureAuthorization } from "./measureAuthorization.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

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
): Promise<IResult<JsonRpcErrorObject | undefined, RequestError>> {
  const { method } = context.message;
  const resource = `${SCHEMA_TYPES.tool}:${tool.toolId}`;
  const evaluated = await measureAuthorization(context.telemetry, method, async () => {
    const answers = await callerPlatformClientOf(context).authz.evaluate({
      checks: [
        { resource, permission: "admit" },
        { resource, permission: "call" },
      ],
      consistency: { kind: "full" },
    });
    return answers.isOk ? answers : err(requestErrorOfStack(answers.error));
  });
  if (!evaluated.isOk) return evaluated;
  const [admit, call] = evaluated.value;
  if (admit === true && (call === true || tool.serverObserved)) return ok(undefined);
  if (isToolStopped(tool)) return ok(toolStopped);
  const admission = await admitCaller(context, method);
  if (!admission.isOk || admission.value !== undefined) return admission;
  return ok({
    code: mcpErrorCodes.permissionMissing,
    message: `The permission ${OBJECT_PERMISSIONS.toolCall} was withdrawn while the call ran.`,
    data: { reason: "permission_missing", permission: OBJECT_PERMISSIONS.toolCall },
  });
}
