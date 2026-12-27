import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IMcpOutcome } from "../interfaces/IMcpOutcome.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import type { IToolCallRequest } from "../interfaces/IToolCallRequest.ts";
import { toolRefusalOf } from "./toolRefusalOf.ts";
import { toolUnavailable } from "./toolUnavailable.ts";
import { inputRefused } from "./inputRefused.ts";
import { readmissionRefusalOf } from "./readmissionRefusalOf.ts";
import { selectedToolOf } from "./selectedToolOf.ts";
import { samePin } from "./samePin.ts";
import { unknownTool } from "./unknownTool.ts";
import type { ICallableTool } from "../interfaces/ICallableTool.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";
import type { findSelectedTool } from "../repositories/findSelectedTool.ts";

/**
 * The outcome the client gets: none of the old server's answer, result or
 * error, once the tool is no longer selected under its name, approved
 * under the same pin and approval, or reached at the same URL (a new URL withdraws the approval, and approving it
 * again must not release an answer of the old one); none either once
 * SpiceDB no longer admits the caller to the tool (`readmissionRefusalOf`:
 * a kill switch, a revoked grant or a stop that took effect meanwhile); and never a request
 * for input, which the gateway does not relay yet (`-31007`).
 *
 * @param context - The MCP request's context.
 * @param call - The call with its exposed name and the tool as it was when the call was admitted.
 * @param outcome - The outcome of the upstream answer.
 * @returns `outcome`, or the refusal that replaces it; or an error when PostgreSQL or SpiceDB could not be asked.
 */
export async function finalOutcomeOf(
  context: IMcpRequestContext,
  call: IToolCallRequest,
  outcome: IMcpOutcome,
): Promise<IResult<IMcpOutcome, IRequestError>> {
  const found = await selectedToolOf(context, call.exposedName);
  if (!found.isOk) return found;
  const now = currentToolOf(call, found.value);
  if ("error" in now) return ok(now);
  const withdrawn = await readmissionRefusalOf(context, now.tool);
  if (!withdrawn.isOk) return withdrawn;
  if (withdrawn.value !== undefined) return ok({ error: withdrawn.value });
  if ("result" in outcome && outcome.result["resultType"] === "input_required") {
    return ok({ error: inputRefused(call.exposedName) });
  }
  return ok(outcome);
}

/**
 * The tool still selected under the call's name, approved under the same pin and approval at the same server.
 *
 * @param call - The call with its exposed name and the tool as it was when the call was admitted.
 * @param now - The selection and stored tool as they are now.
 * @returns The stored tool now, or the refusal that replaces the outcome.
 */
function currentToolOf(
  call: IToolCallRequest,
  now: Awaited<ReturnType<typeof findSelectedTool>>,
): { readonly tool: ICallableTool } | { readonly error: IJsonRpcErrorObject } {
  if (now === undefined || now.selected.toolId !== call.tool.toolId)
    return { error: unknownTool(call.exposedName) };
  if (now.tool === undefined) return { error: toolUnavailable(call.exposedName) };
  const refusal = toolRefusalOf({
    exposedName: call.exposedName,
    selected: now.selected,
    tool: samePin(call.tool, now.tool) ? now.tool : { ...now.tool, status: "changed" },
  });
  return refusal === undefined ? { tool: now.tool } : { error: refusal };
}
