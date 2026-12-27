import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { OBJECT_PERMISSIONS } from "../../../constants/OBJECT_PERMISSIONS.ts";
import { SCHEMA_TYPES } from "../../../constants/SCHEMA_TYPES.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import { callerPlatformClientOf } from "../../../services/callerPlatformClientOf.ts";
import type { ICallableTool } from "../interfaces/ICallableTool.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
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
 *
 * @param context - The MCP request's context with the caller, telemetry and method.
 * @param tool - The tool as PostgreSQL holds it after the call.
 * @returns Undefined when the outcome passes, the refusal otherwise, or an error when SpiceDB could not be asked.
 */
export async function readmissionRefusalOf(
  context: IMcpRequestContext,
  tool: ICallableTool,
): Promise<IResult<IJsonRpcErrorObject | undefined, IRequestError>> {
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
  if (admit === true && (call === true || tool.isServerObserved)) return ok(undefined);
  if (isToolStopped(tool)) return ok(toolStopped);
  const admission = await admitCaller(context, method);
  if (!admission.isOk || admission.value !== undefined) return admission;
  return ok({
    code: MCP_ERROR_CODES.permissionMissing,
    message: `The permission ${OBJECT_PERMISSIONS.toolCall} was withdrawn while the call ran.`,
    data: { reason: "permission_missing", permission: OBJECT_PERMISSIONS.toolCall },
  });
}
