import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import { openCallRecord } from "../../../services/openCallRecord.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";
import type { IMcpForward } from "../interfaces/IMcpForward.ts";
import type { IMcpOutcome } from "../interfaces/IMcpOutcome.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import type { IToolCallDecision } from "../interfaces/IToolCallDecision.ts";
import type { IToolCallRequest } from "../interfaces/IToolCallRequest.ts";
import { auditedToolCallOf } from "./auditedToolCallOf.ts";
import { toolRefusalOf } from "./toolRefusalOf.ts";
import { toolUnavailable } from "./toolUnavailable.ts";
import { toolCallParamsSchema } from "../schemas/toolCallParamsSchema.ts";
import { argumentErrorsOf } from "./argumentErrorsOf.ts";
import { authorizeToolCall } from "./authorizeToolCall.ts";
import { credentialHeadersOf } from "./credentialHeadersOf.ts";
import { paramHeadersOf } from "./paramHeadersOf.ts";
import { notRecorded } from "./notRecorded.ts";
import { recordToolCall } from "./recordToolCall.ts";
import { echoesOf } from "../../../services/echoesOf.ts";
import { errorFieldsOf } from "../../../services/errorFieldsOf.ts";
import { forwardToolCall } from "./forwardToolCall.ts";
import { selectedToolOf } from "./selectedToolOf.ts";
import { refused } from "./refused.ts";
import { admittedOr } from "./admittedOr.ts";
import { internalFailure } from "./internalFailure.ts";
import { schemaUnusable } from "./schemaUnusable.ts";
import { unknownTool } from "./unknownTool.ts";

/**
 * `tools/call`: the exposed name is looked up
 * among the virtual server's selected tools in PostgreSQL, never split
 * (`-32602` when it is not one), together with the tool and its server,
 * which must be available (`toolRefusalOf`); then the call path runs in its fixed order:
 * authorisation (one evaluation of `gateway#admitted`, `tool#admit` and
 * `tool#call`, which decides before the tool's availability is told),
 * `Mcp-Param-*` headers and arguments against the pinned
 * input schema, credential, the `in_flight` audit record, forward, and the
 * final record, without an event. A call
 * that ends before the forward is recorded too, unless its tool never
 * resolved (malformed params, an unknown name), a protocol error. A dynamic
 * secret is released as soon as the upstream call is over. The forward runs while the
 * answer streams: the upstream request carries the client's progress
 * token and a child of its trace, relays progress, is timed per server
 * (`measureUpstream`), and is closed when the client goes away. Before
 * the outcome is passed on, the selection and the tool are read again: a
 * tool no longer selected, approved under the same pin, or reached at the
 * same URL loses its outcome. The upstream answer becomes the client's by
 * `upstreamOutcomeOf`; a request for input, which the gateway does not
 * relay yet, ends the call with `-31007`. A request refused before its
 * tool is known is refused as the caller's admission would refuse it, so
 * a stopped person learns nothing of the virtual server's tools.
 *
 * @param context - The MCP request's context with the message, virtual server and caller.
 * @returns The outcome of a call that ends before the forward, the forward that streams the answer, or an error.
 */
export async function callTool(
  context: IMcpRequestContext,
): Promise<IResult<IMcpOutcome | { readonly forward: IMcpForward }, RequestError>> {
  const params = toolCallParamsSchema.safeParse(context.message.params);
  if (!params.success) {
    return admittedOr(context, {
      code: MCP_ERROR_CODES.invalidParams,
      message: "tools/call needs params.name as a string and params.arguments, when sent, as an object.",
      data: { reason: "invalid_params" },
    });
  }
  const { name: exposedName, arguments: args = {}, _meta: meta } = params.data;
  const found = await selectedToolOf(context, exposedName);
  if (!found.isOk) return found;
  if (found.value === undefined) return admittedOr(context, unknownTool(exposedName));
  const { selected, tool } = found.value;
  if (tool === undefined) return admittedOr(context, toolUnavailable(exposedName));
  const audited = auditedToolCallOf(context, { exposedName, selected, tool });
  const call: IToolCallRequest = {
    exposedName,
    tool,
    arguments: args,
    ...(meta.progressToken === undefined ? {} : { progressToken: meta.progressToken }),
  };
  const recorded = (decision: IToolCallDecision, error: IJsonRpcErrorObject) =>
    recordToolCall(context, { call: audited, decision, error }).then(ok);

  // 1. Authorisation. A server's tools are served while its last full listing is at most two check intervals old.
  const checkedBefore = new Date(Date.now() - 2 * context.config.definitionChecks.interval);
  const authorized = await authorizeToolCall(
    context,
    call,
    toolRefusalOf(exposedName, selected, tool, checkedBefore),
  );
  if (!authorized.isOk) return authorized;
  const { decision, error: denied } = authorized.value;
  if (denied !== undefined) return recorded(decision, denied);
  const inputSchema = tool.approvedDefinition?.["inputSchema"];
  const paramHeaders = paramHeadersOf(inputSchema, args, context.paramHeaders);
  if (!paramHeaders.isOk) {
    if (paramHeaders.error.code !== "tool_header_annotation_invalid") return paramHeaders;
    // Nobody refused the call: the gateway cannot check it, a failure under its decision.
    return recorded(decision, schemaUnusable(exposedName));
  }
  const checked = await argumentErrorsOf({ hash: tool.approvedDefinitionHash ?? "", inputSchema }, args);
  if (!checked.isOk) {
    context.logger.error("argument check failed", {
      toolId: tool.toolId,
      ...errorFieldsOf(checked.error.cause ?? checked.error),
    });
    return recorded(decision, internalFailure());
  }
  if ("unusable" in checked.value) {
    context.logger.warn("pinned input schema unusable", {
      toolId: tool.toolId,
      reason: checked.value.unusable,
    });
    return recorded(decision, schemaUnusable(exposedName));
  }
  const invalid = "isTimedOut" in checked.value ? undefined : checked.value.paths;
  if (invalid === undefined || invalid.length > 0) {
    const error =
      invalid === undefined
        ? {
            code: MCP_ERROR_CODES.invalidParams,
            message: `The arguments of ${exposedName} could not be checked against its input schema in time; shorten them or ask an administrator to review the tool.`,
            data: { reason: "arguments_unchecked" },
          }
        : {
            code: MCP_ERROR_CODES.invalidParams,
            message: `The arguments of ${exposedName} do not match its input schema at ${invalid.map((path) => (path === "" ? "/" : path)).join(", ")}.`,
            data: { reason: "invalid_arguments", paths: invalid },
          };
    return recorded(refused(decision, "invalid_request"), error);
  }
  // 2. Credential injection (FUN-77, FUN-82).
  const credential = await credentialHeadersOf(context, call);
  if ("error" in credential) return recorded(refused(decision, "connection_missing"), credential.error);

  // The `in_flight` record, before the first upstream request.
  const opened = await openCallRecord(context, { call: audited, decision });
  if (!opened.isOk) {
    context.logger.error("tool call not recorded", errorFieldsOf(opened.error.cause ?? opened.error));
    // No upstream request follows: a dynamic secret's lease ends here.
    await credential.release();
    return ok({ error: notRecorded(false) });
  }
  const record = opened.value;

  // 3. Forward, while the answer streams; nothing of the answer that repeats the credential reaches the client.
  const echoes = echoesOf(credential.headers);
  return ok({
    forward: (stream) =>
      forwardToolCall(
        context,
        { call, record, decision, credential, paramHeaders: paramHeaders.value, echoes },
        stream,
      ),
  });
}
