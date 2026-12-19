import { attempt, err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { mcpErrorCodes } from "../constants/mcpErrorCodes.ts";
import { upstreamErrorCodes } from "@fundusstack/mcp-gateway-upstream";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { CallDecision } from "../../audit/interfaces/CallDecision.ts";
import type { CallEnding } from "../../audit/interfaces/CallEnding.ts";
import { finishCallRecord } from "../../audit/services/finishCallRecord.ts";
import type { OpenCallRecord } from "../../audit/interfaces/OpenCallRecord.ts";
import { openCallRecord } from "../../audit/services/openCallRecord.ts";
import { measureUpstream } from "../../../services/measureUpstream.ts";
import { requestErrorOfUpstream } from "../../../errors/requestErrorOfUpstream.ts";
import { requestErrorOf } from "../../../errors/requestErrorOf.ts";
import type { CallableTool } from "../interfaces/CallableTool.ts";
import type { JsonRpcErrorObject } from "../interfaces/JsonRpcErrorObject.ts";
import type { McpForward } from "../interfaces/McpForward.ts";
import type { McpOutcome } from "../interfaces/McpOutcome.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";
import type { McpStream } from "../interfaces/McpStream.ts";
import type { ToolCallDecision } from "../interfaces/ToolCallDecision.ts";
import type { ToolCallRequest } from "../interfaces/ToolCallRequest.ts";
import { auditedToolCallOf } from "./auditedToolCallOf.ts";
import { callEndingOf } from "./callEndingOf.ts";
import { nestingExceeds } from "./nestingExceeds.ts";
import { toolRefusalOf } from "./toolRefusalOf.ts";
import { toolUnavailable } from "./toolUnavailable.ts";
import { refusalReasonOf } from "./refusalReasonOf.ts";
import { inputRefused } from "./inputRefused.ts";
import { upstreamOutcomeOf } from "./upstreamOutcomeOf.ts";
import { upstreamFailureOf } from "./upstreamFailureOf.ts";
import { findSelectedTool } from "../repositories/findSelectedTool.ts";
import { toolCallParamsSchema } from "../schemas/toolCallParamsSchema.ts";
import { admitCaller } from "./admitCaller.ts";
import { readmissionRefusalOf } from "./readmissionRefusalOf.ts";
import { argumentErrorsOf } from "./argumentErrorsOf.ts";
import { authorizeToolCall } from "./authorizeToolCall.ts";
import { connectionMissing } from "./connectionMissing.ts";
import { credentialHeadersOf } from "./credentialHeadersOf.ts";
import { paramHeadersOf } from "./paramHeadersOf.ts";
import { notRecorded } from "./notRecorded.ts";
import { recordToolCall } from "./recordToolCall.ts";
import { echoesOf } from "../../../services/echoesOf.ts";
import { repeatsCredential } from "../../../services/repeatsCredential.ts";
import { withoutEchoedCredential } from "./withoutEchoedCredential.ts";
import { errorFieldsOf } from "../../../services/errorFieldsOf.ts";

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
 */
export async function callTool(
  context: McpRequestContext,
): Promise<IResult<McpOutcome | { readonly forward: McpForward }, RequestError>> {
  const params = toolCallParamsSchema.safeParse(context.message.params);
  if (!params.success) {
    return admittedOr(context, {
      code: mcpErrorCodes.invalidParams,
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
  const call: ToolCallRequest = {
    exposedName,
    tool,
    arguments: args,
    ...(meta.progressToken === undefined ? {} : { progressToken: meta.progressToken }),
  };
  const recorded = (decision: ToolCallDecision, error: JsonRpcErrorObject) =>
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
  const invalid = "timedOut" in checked.value ? undefined : checked.value.paths;
  if (invalid === undefined || invalid.length > 0) {
    const error =
      invalid === undefined
        ? {
            code: mcpErrorCodes.invalidParams,
            message: `The arguments of ${exposedName} could not be checked against its input schema in time; shorten them or ask an administrator to review the tool.`,
            data: { reason: "arguments_unchecked" },
          }
        : {
            code: mcpErrorCodes.invalidParams,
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
    forward: async (stream) => {
      const started = performance.now();
      let upstreamDurationMs: number | undefined;
      const forwarded = await attempt(async (): Promise<IResult<McpOutcome, RequestError>> => {
        // A dynamic secret's lease ends with the upstream call.
        const answered = await attempt(() =>
          measureUpstream(context.telemetry, { method: "tools/call" }, () =>
            context.upstream.callTool(
              { url: tool.serverUrl, tenantId: context.caller.tenantId },
              {
                name: tool.name,
                arguments: args,
                paramHeaders: paramHeaders.value,
                // The gateway relays no input requests yet, so it declares no capability upstream.
                clientCapabilities: {},
                ...(call.progressToken === undefined
                  ? {}
                  : {
                      progressToken: call.progressToken,
                      onProgress: (progress) => {
                        // A progress message that repeats the credential is dropped, never relayed.
                        if (!repeatsCredential(progress, echoes))
                          stream.notify("notifications/progress", progress);
                      },
                    }),
              },
              { headers: credential.headers, trace: context.trace, signal: stream.signal },
            ),
          ),
        );
        // The secret sources still throw (FUN-261).
        const released = await attempt(() => credential.release());
        upstreamDurationMs = Math.round(performance.now() - started);
        if (!answered.isOk) return err(requestErrorOf(answered.error));
        if (!released.isOk) return err(requestErrorOf(released.error));
        const answer = answered.value;
        let outcome: McpOutcome;
        if (answer.isOk) {
          outcome =
            answer.value.result !== undefined && nestingExceeds(answer.value.result, MAX_RESULT_NESTING)
              ? { error: unusableAnswer(exposedName) }
              : upstreamOutcomeOf(answer.value, exposedName);
        } else {
          if (stream.signal.aborted) return ok(await cancelled(context, record, upstreamDurationMs));
          const failure = answer.error;
          // A request the upstream client could not build is a failure of the gateway.
          if (failure.code === "internal") return err(requestErrorOfUpstream(failure));
          outcome = { error: upstreamFailureOf({ ...failure, code: failure.code }, exposedName) };
          // The target refused the person's token: renewed on the next call, and the person learns how to reconnect.
          if (outcome.error.data?.["reason"] === upstreamErrorCodes.unauthorized && credential.rejected) {
            const marked = await credential.rejected();
            if (!marked.isOk) return marked;
            outcome = { error: connectionMissing(context, call, "connection_rejected") };
          }
          context.logger.warn("tool call failed upstream", {
            toolId: tool.toolId,
            reason: String(outcome.error.data?.["reason"]),
          });
        }
        return passedOn(context, { call, record, decision, echoes, stream }, outcome, upstreamDurationMs);
      });
      const failure = forwarded.isOk
        ? forwarded.value.isOk
          ? undefined
          : forwarded.value.error
        : requestErrorOf(forwarded.error);
      if (failure === undefined && forwarded.isOk && forwarded.value.isOk) return forwarded.value.value;
      if (stream.signal.aborted) return cancelled(context, record, upstreamDurationMs);
      // The upstream request may have run: the call is `unknown`, and the client must check before repeating it.
      context.logger.error("tool call failed after its forward", {
        toolId: tool.toolId,
        ...errorFieldsOf(failure?.cause ?? failure),
      });
      const finished = await finishToolCall(context, record, {
        outcome: "unknown",
        errorCode: mcpErrorCodes.internalError,
        ...(upstreamDurationMs === undefined ? {} : { upstreamDurationMs }),
      });
      return { error: finished ? mayHaveRun() : notRecorded(true) };
    },
  });
}

/**
 * The outcome of a forwarded call that reaches the client: checked again
 * (`finalOutcomeOf`), without a repeated credential, and recorded before it
 * is passed on; an outcome the gateway refused (input request, a tool
 * changed or stopped meanwhile) is a denied call.
 */
async function passedOn(
  context: McpRequestContext,
  input: {
    readonly call: ToolCallRequest;
    readonly record: OpenCallRecord;
    readonly decision: ToolCallDecision;
    readonly echoes: ReturnType<typeof echoesOf>;
    readonly stream: McpStream;
  },
  answer: McpOutcome,
  upstreamDurationMs: number,
): Promise<IResult<McpOutcome, RequestError>> {
  const { call, record, decision } = input;
  const final = await finalOutcomeOf(context, call, answer);
  if (!final.isOk) return final;
  const outcome = withoutEchoedCredential(final.value, input.echoes, call.exposedName);
  if ("error" in outcome && outcome.error.data?.["reason"] === "credential_echoed") {
    context.logger.warn("tool call answer repeated its credential", { toolId: call.tool.toolId });
  }
  // A client that went away while the result was checked never gets it: the call is `cancelled`.
  if (input.stream.signal.aborted) return ok(await cancelled(context, record, upstreamDurationMs));
  // 5. Audit record and event (FUN-78), before the outcome reaches the client.
  const reason = "error" in outcome ? refusalReasonOf(outcome.error) : undefined;
  const finished = await finishToolCall(
    context,
    record,
    reason === undefined
      ? callEndingOf(outcome, upstreamDurationMs)
      : {
          outcome: "denied",
          errorCode: "error" in outcome ? outcome.error.code : 0,
          upstreamDurationMs,
        },
    reason === undefined ? decision : refused(decision, reason),
  );
  return ok(finished ? outcome : { error: notRecorded(true) });
}

/** The tool selected under an exposed name with the tool and its server, read in a transaction of its own. */
function selectedToolOf(
  context: McpRequestContext,
  exposedName: string,
): Promise<IResult<Awaited<ReturnType<typeof findSelectedTool>>, RequestError>> {
  return withTenantTransaction(context, async (transaction) =>
    ok(await findSelectedTool(transaction, { virtualServerId: context.virtualServer.id, exposedName })),
  );
}

/** Finalises the record of a call whose client went away; the answer reaches nobody. */
async function cancelled(
  context: McpRequestContext,
  record: OpenCallRecord,
  upstreamDurationMs: number | undefined,
): Promise<McpOutcome> {
  context.logger.debug("tool call cancelled by the client", { auditRecordId: record.id });
  await finishToolCall(context, record, {
    outcome: "cancelled",
    ...(upstreamDurationMs === undefined ? {} : { upstreamDurationMs }),
  });
  return { error: mayHaveRun() };
}

/**
 * Writes the final state of an `in_flight` record with the call's one
 * event under `decision`: the one the call was admitted under, or `denied`
 * by a refusal after the upstream request. `false` when it could not be
 * written: the client is then told the call may have run, and the record
 * is left `in_flight` for the sweeper.
 */
async function finishToolCall(
  context: McpRequestContext,
  record: OpenCallRecord,
  ending: CallEnding,
  decision: CallDecision = record.decision,
): Promise<boolean> {
  const finished = await finishCallRecord(context, { record, decision, ending });
  if (finished.isOk) return true;
  context.logger.error("tool call not recorded", errorFieldsOf(finished.error.cause ?? finished.error));
  return false;
}

/**
 * The outcome the client gets: none of the old server's answer, result or
 * error, once the tool is no longer selected under its name, approved
 * under the same pin and approval, or reached at the same URL (a new URL withdraws the approval, and approving it
 * again must not release an answer of the old one); none either once
 * SpiceDB no longer admits the caller to the tool (`readmissionRefusalOf`:
 * a kill switch, a revoked grant or a stop that took effect meanwhile); and never a request
 * for input, which the gateway does not relay yet (`-31007`).
 */
async function finalOutcomeOf(
  context: McpRequestContext,
  call: ToolCallRequest,
  outcome: McpOutcome,
): Promise<IResult<McpOutcome, RequestError>> {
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

/** Whether a tool is still approved under the pin, the approval and the URL a call was admitted under. */
function samePin(then: CallableTool, now: CallableTool): boolean {
  return (
    now.approvedDefinitionHash === then.approvedDefinitionHash &&
    now.approvedAt?.getTime() === then.approvedAt?.getTime() &&
    now.serverUrl === then.serverUrl
  );
}

/**
 * The audit decision of a call the authorisation let through and a later
 * step refused: `denied` with that step's reason, whatever the
 * authorisation decided.
 */
function refused(decision: ToolCallDecision, reason: ToolCallDecision["reason"]): ToolCallDecision {
  return { ...decision, decision: "denied", reason };
}

/** `error`, unless the caller is not admitted to the gateway at all: then that refusal (`admitCaller`). */
async function admittedOr(
  context: McpRequestContext,
  error: JsonRpcErrorObject,
): Promise<IResult<McpOutcome, RequestError>> {
  const refusal = await admitCaller(context, context.message.method);
  return refusal.isOk ? ok({ error: refusal.value ?? error }) : refusal;
}

/** Deepest nesting of a tool result the gateway passes on; JSON.stringify fails far deeper. */
const MAX_RESULT_NESTING = 512;

/** `-31005`: an answer nested too deep to pass on, like any malformed answer. */
function unusableAnswer(exposedName: string): JsonRpcErrorObject {
  return {
    code: mcpErrorCodes.upstreamUnavailable,
    message: `The target system of the tool ${exposedName} gave no valid answer; try again later.`,
    data: { reason: "upstream_protocol_error" },
  };
}

/** `-32603`: the gateway failed the call before forwarding it; nothing ran. */
function internalFailure(): JsonRpcErrorObject {
  return {
    code: mcpErrorCodes.internalError,
    message: "The MCP gateway failed to handle the call, which was not executed; try again later.",
    data: { reason: "internal_error" },
  };
}

/** `-32603`: the gateway failed after the call reached the target system, which may have executed it. */
function mayHaveRun(): JsonRpcErrorObject {
  return {
    code: mcpErrorCodes.internalError,
    message:
      "The MCP gateway failed after the call reached the target system, which may have executed it; check the target system before you repeat it.",
    data: { reason: "internal_error" },
  };
}

/**
 * `-32603`: the tool's approved input schema admits no call, since the
 * gateway cannot check arguments or headers against it.
 */
function schemaUnusable(exposedName: string): JsonRpcErrorObject {
  return {
    code: mcpErrorCodes.internalError,
    message: `The approved input schema of ${exposedName} cannot be checked by the MCP gateway; ask an administrator to review the tool.`,
    data: { reason: "input_schema_unusable" },
  };
}

/** `-32602`: the virtual server selects no tool of that name. */
function unknownTool(exposedName: string): JsonRpcErrorObject {
  return {
    code: mcpErrorCodes.invalidParams,
    message: `Unknown tool: ${exposedName}.`,
    data: { reason: "unknown_tool" },
  };
}
