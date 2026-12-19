import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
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
): Promise<IResult<IMcpOutcome, RequestError>> {
  const found = await selectedToolOf(context, call.exposedName);
  if (!found.isOk) return found;
  const now = found.value;
  if (now === undefined || now.selected.toolId !== call.tool.toolId)
    return ok({ error: unknownTool(call.exposedName) });
  if (now.tool === undefined) return ok({ error: toolUnavailable(call.exposedName) });
  const refusal = toolRefusalOf(
    call.exposedName,
    now.selected,
    samePin(call.tool, now.tool) ? now.tool : { ...now.tool, status: "changed" },
  );
  if (refusal !== undefined) return ok({ error: refusal });
  const withdrawn = await readmissionRefusalOf(context, now.tool);
  if (!withdrawn.isOk) return withdrawn;
  if (withdrawn.value !== undefined) return ok({ error: withdrawn.value });
  if ("result" in outcome && outcome.result["resultType"] === "input_required") {
    return ok({ error: inputRefused(call.exposedName) });
  }
  return ok(outcome);
}
