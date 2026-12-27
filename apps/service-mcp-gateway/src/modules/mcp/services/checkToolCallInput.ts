import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";
import { errorFieldsOf } from "../../../services/errorFieldsOf.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import type { IToolCallDecision } from "../interfaces/IToolCallDecision.ts";
import type { IToolCallRefusal } from "../interfaces/IToolCallRefusal.ts";
import type { IToolCallRequest } from "../interfaces/IToolCallRequest.ts";
import { argumentErrorsOf } from "./argumentErrorsOf.ts";
import { internalFailure } from "./internalFailure.ts";
import { paramHeadersOf } from "./paramHeadersOf.ts";
import { refused } from "./refused.ts";
import { schemaUnusable } from "./schemaUnusable.ts";

/**
 * Checks an authorised call's `Mcp-Param-*` headers and arguments against
 * the pinned input schema (after step 1 of `callTool`). A schema the
 * gateway cannot check with, or a check that failed, ends the call under
 * its decision; arguments that do not match it, or could not be checked
 * in time, are a refusal (`invalid_request`).
 *
 * @param context - The MCP request's context with the `Mcp-Param-*` headers.
 * @param call - The call with its tool and arguments.
 * @param decision - The decision the call was authorised under.
 * @returns The headers to send upstream, or the refusal that ends the call; the `-32020` mismatch as an error.
 */
export async function checkToolCallInput(
  context: IMcpRequestContext,
  call: IToolCallRequest,
  decision: IToolCallDecision,
): Promise<IResult<{ readonly paramHeaders: Record<string, string> } | IToolCallRefusal, IRequestError>> {
  const { tool, exposedName } = call;
  const inputSchema = tool.approvedDefinition?.["inputSchema"];
  const paramHeaders = paramHeadersOf(inputSchema, call.arguments, context.paramHeaders);
  if (!paramHeaders.isOk) {
    if (paramHeaders.error.code !== "tool_header_annotation_invalid") return paramHeaders;
    // Nobody refused the call: the gateway cannot check it, a failure under its decision.
    return ok({ decision, error: schemaUnusable(exposedName) });
  }
  const refusal = await argumentsRefusalOf(context, call, decision);
  return ok(refusal ?? { paramHeaders: paramHeaders.value });
}

/**
 * The refusal of a call whose arguments do not match the pinned input schema.
 *
 * @param context - The MCP request's context with the logger.
 * @param call - The call with its tool and arguments.
 * @param decision - The decision the call was authorised under.
 * @returns The refusal, or undefined when the arguments match.
 */
async function argumentsRefusalOf(
  context: IMcpRequestContext,
  call: IToolCallRequest,
  decision: IToolCallDecision,
): Promise<IToolCallRefusal | undefined> {
  const { tool, exposedName } = call;
  const inputSchema = tool.approvedDefinition?.["inputSchema"];
  const checked = await argumentErrorsOf(
    { hash: tool.approvedDefinitionHash ?? "", inputSchema },
    call.arguments,
  );
  if (!checked.isOk) {
    context.logger.error("argument check failed", {
      toolId: tool.toolId,
      ...errorFieldsOf(checked.error.cause ?? checked.error),
    });
    return { decision, error: internalFailure() };
  }
  if ("unusable" in checked.value) {
    context.logger.warn("pinned input schema unusable", {
      toolId: tool.toolId,
      reason: checked.value.unusable,
    });
    return { decision, error: schemaUnusable(exposedName) };
  }
  const invalid = "isTimedOut" in checked.value ? undefined : checked.value.paths;
  if (invalid !== undefined && invalid.length === 0) return undefined;
  return { decision: refused(decision, "invalid_request"), error: invalidArguments(exposedName, invalid) };
}

/**
 * `-32602` for arguments that do not match the input schema, or could not be checked against it in time.
 *
 * @param exposedName - The name the client called the tool by.
 * @param invalid - The failing argument paths; undefined when the check took too long.
 * @returns The JSON-RPC error.
 */
function invalidArguments(exposedName: string, invalid: readonly string[] | undefined): IJsonRpcErrorObject {
  if (invalid === undefined) {
    return {
      code: MCP_ERROR_CODES.invalidParams,
      message: `The arguments of ${exposedName} could not be checked against its input schema in time; shorten them or ask an administrator to review the tool.`,
      data: { reason: "arguments_unchecked" },
    };
  }
  return {
    code: MCP_ERROR_CODES.invalidParams,
    message: `The arguments of ${exposedName} do not match its input schema at ${invalid.map((path) => (path === "" ? "/" : path)).join(", ")}.`,
    data: { reason: "invalid_arguments", paths: invalid },
  };
}
