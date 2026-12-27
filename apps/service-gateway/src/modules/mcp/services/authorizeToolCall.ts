import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import { OBJECT_PERMISSIONS } from "../../../constants/OBJECT_PERMISSIONS.ts";
import { SCHEMA_TYPES } from "../../../constants/SCHEMA_TYPES.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import type { IToolCallDecision } from "../interfaces/IToolCallDecision.ts";
import type { IToolCallAuthorization } from "../interfaces/IToolCallAuthorization.ts";
import type { IToolCallRequest } from "../interfaces/IToolCallRequest.ts";
import { catalogPath } from "../constants/catalogPath.ts";
import { refusalReasonOf } from "./refusalReasonOf.ts";
import { isToolStopped } from "./isToolStopped.ts";
import { toolStopped } from "./toolStopped.ts";
import { admissionRefusalOf } from "./admissionRefusalOf.ts";
import { admitCaller } from "./admitCaller.ts";
import { evaluateForCaller } from "./evaluateForCaller.ts";
import { forwardedOriginOf } from "../../../services/forwardedOriginOf.ts";

/**
 * Step 1 of the call path: the authorisation of the call.
 * The precedence is the caller's admission, then the refusal
 * PostgreSQL's state of the tool and its server gives (`refusal`, from
 * `toolRefusalOf`: moved, approval, freshness), then
 * `tool#admit`, which observe mode widens only while the server's
 * PostgreSQL record is observed too: without it the call is `-31001`, naming
 * `gateway/tool#call` and linking the catalog. A kill
 * switch on the tool or its server is decided by `tool#admit` alone (the
 * exclusion `blocked`); when PostgreSQL holds the tool as stopped
 * (`isToolStopped`), that refusal is told as `-31003` instead. A tool
 * the state refuses costs the admission check on its own, as an unknown
 * name does, so a stopped person cannot tell such a tool from an unknown
 * one by the time the answer takes; only a callable tool, which the
 * catalog shows anyway, is evaluated in one request of `gateway#admitted`,
 * `tool#admit` and `tool#call`. Uncached and fully
 * consistent, so a revoked grant or a kill switch stops the next call. The decision is what the audit step records; `error` is
 * set when the call is refused.
 *
 * @param context - The MCP request's context with the caller and the request's headers.
 * @param call - The call with its exposed name and the callable tool.
 * @param refusal - The refusal of the tool's state in PostgreSQL, or undefined when the state admits the call.
 * @returns The decision and, for a refused call, the JSON-RPC error; or an error when SpiceDB could not be asked.
 */
export async function authorizeToolCall(
  context: IMcpRequestContext,
  call: IToolCallRequest,
  refusal: IJsonRpcErrorObject | undefined,
): Promise<IResult<IToolCallAuthorization, IRequestError>> {
  const { method } = context.message;
  if (refusal !== undefined) return refusedByState(context, refusal);
  const tool = `${SCHEMA_TYPES.tool}:${call.tool.toolId}`;
  const evaluated = await evaluateForCaller(context, [
    { resource: tool, permission: "admit" },
    { resource: tool, permission: "call" },
  ]);
  if (!evaluated.isOk) return evaluated;
  const { isAdmitted, results } = evaluated.value;
  if (!isAdmitted) {
    const refused = await admissionRefusalOf(context, method);
    return refused.isOk ? ok(admissionDenied(refused.value)) : refused;
  }
  return ok(toolDecisionOf(context, call, results));
}

/**
 * The decision on a call the tool's state in PostgreSQL refuses, after the caller's admission alone.
 *
 * @param context - The MCP request's context with the caller.
 * @param refusal - The refusal of the tool's state.
 * @returns The denied decision with the admission's refusal or `refusal`; or an error when SpiceDB could not be asked.
 */
async function refusedByState(
  context: IMcpRequestContext,
  refusal: IJsonRpcErrorObject,
): Promise<IResult<IToolCallAuthorization, IRequestError>> {
  const admission = await admitCaller(context, context.message.method);
  if (!admission.isOk) return admission;
  if (admission.value !== undefined) return ok(admissionDenied(admission.value));
  const reason = refusalReasonOf(refusal) ?? "invalid_request";
  return ok({
    decision: { decision: "denied", reason, permission: OBJECT_PERMISSIONS.toolCall },
    error: refusal,
  });
}

/**
 * The decision on an admitted caller's call by `tool#admit` and `tool#call`.
 *
 * @param context - The MCP request's context with the request's headers.
 * @param call - The call with its exposed name and the callable tool.
 * @param results - Whether `tool#admit` and `tool#call` held.
 * @returns The decision and, for a refused call, the JSON-RPC error.
 */
function toolDecisionOf(
  context: IMcpRequestContext,
  call: IToolCallRequest,
  results: readonly boolean[],
): IToolCallAuthorization {
  const permission = OBJECT_PERMISSIONS.toolCall;
  // `tool#admit` is what is enforced; `tool#call` only tells allowed from observed, so an answer
  // where `call` held but `admit` did not is a refusal, failing closed. Observe mode admits a call
  // without `call` only while PostgreSQL says so too: switching it off enforces the next call even
  // before SpiceDB applied the deletion of `server#observed`.
  const [admit, granted] = results;
  if (admit === true && granted === true)
    return { decision: { decision: "allowed", reason: "granted", permission } };
  if (admit === true && call.tool.isServerObserved) {
    return { decision: { decision: "observed", reason: "permission_missing", permission } };
  }
  if (isToolStopped(call.tool)) {
    return { decision: { decision: "denied", reason: "stopped", permission }, error: toolStopped };
  }
  const origin = forwardedOriginOf(context.request.headers);
  const url = origin === undefined ? undefined : `${origin}${catalogPath}`;
  return {
    decision: { decision: "denied", reason: "permission_missing", permission },
    error: {
      code: MCP_ERROR_CODES.permissionMissing,
      message: `Calling the tool ${call.exposedName} needs the permission ${permission}; ask an administrator of the gateway to grant it to you${url === undefined ? "" : `. The catalog shows the tools you can use: ${url}`}.`,
      data: { reason: "permission_missing", permission, ...(url === undefined ? {} : { url }) },
    },
  };
}

/** The decision on a caller `gateway#admitted` refused, with that refusal (`admissionRefusalOf`). */
function admissionDenied(error: IJsonRpcErrorObject): {
  readonly decision: IToolCallDecision;
  readonly error: IJsonRpcErrorObject;
} {
  return {
    decision: {
      decision: "denied",
      reason: error.code === MCP_ERROR_CODES.stopped ? "stopped" : "permission_missing",
      permission: OBJECT_PERMISSIONS.gatewayAdmitted,
    },
    error,
  };
}
