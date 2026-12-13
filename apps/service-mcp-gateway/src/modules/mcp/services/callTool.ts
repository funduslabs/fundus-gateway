import { isFundusError } from "@funduslabs/core";
import { mcpErrorCodes } from "@funduslabs/mcp-gateway-contracts";
import { upstreamErrorCodes } from "@funduslabs/mcp-gateway-upstream";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import {
  type CallDecision,
  type CallEnding,
  finishCallRecord,
  type OpenCallRecord,
  openCallRecord,
} from "../../audit/index.ts";
import { measureUpstream } from "../../../shared/upstream/measureUpstream.ts";
import type { CallableTool } from "../interfaces/CallableTool.ts";
import type { JsonRpcErrorObject } from "../interfaces/JsonRpcErrorObject.ts";
import type { McpForward } from "../interfaces/McpForward.ts";
import type { McpOutcome } from "../interfaces/McpOutcome.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";
import type { ToolCallDecision } from "../interfaces/ToolCallDecision.ts";
import type { ToolCallRequest } from "../interfaces/ToolCallRequest.ts";
import { auditedToolCallOf } from "../mappers/auditedToolCallOf.ts";
import { callEndingOf } from "../mappers/callEndingOf.ts";
import { nestingExceeds } from "../mappers/nestingExceeds.ts";
import { toolRefusalOf, toolUnavailable } from "../mappers/toolRefusalOf.ts";
import { refusalReasonOf } from "../mappers/refusalReasonOf.ts";
import { inputRefused, upstreamOutcomeOf } from "../mappers/upstreamOutcomeOf.ts";
import { upstreamFailureOf } from "../mappers/upstreamFailureOf.ts";
import { findSelectedTool } from "../repositories/findSelectedTool.ts";
import { toolCallParamsSchema } from "../schemas/toolCallParamsSchema.ts";
import { admitCaller } from "./admitCaller.ts";
import { readmissionRefusalOf } from "./readmissionRefusalOf.ts";
import { argumentErrorsOf } from "./argumentErrorsOf.ts";
import { authorizeToolCall } from "./authorizeToolCall.ts";
import { connectionMissing, credentialHeadersOf } from "./credentialHeadersOf.ts";
import { paramHeadersOf } from "./paramHeadersOf.ts";
import { notRecorded, reasonOf, recordToolCall } from "./recordToolCall.ts";
import { echoesOf, repeatsCredential } from "../../../shared/secrets/credentialEchoes.ts";
import { withoutEchoedCredential } from "./withoutEchoedCredential.ts";

/**
 * `tools/call` (ADR 0002 §2.6, ADR 0017): the exposed name is looked up
 * among the virtual server's selected tools in PostgreSQL, never split
 * (`-32602` when it is not one), together with the tool and its server,
 * which must be available (`toolRefusalOf`); then the call path runs in its fixed order:
 * authorisation (one evaluation of `gateway#admitted`, `tool#admit` and
 * `tool#call`, which decides before the tool's availability is told),
 * `Mcp-Param-*` headers and arguments against the pinned
 * input schema, credential, the `in_flight` audit record, forward, and the
 * final record with its one event (ADR 0002 §8, ADR 0003, ADR 0022). A call
 * that ends before the forward is recorded too, unless its tool never
 * resolved (malformed params, an unknown name), a protocol error. A dynamic
 * secret is released as soon as the upstream call is over. The forward runs while the
 * answer streams: the upstream request carries the client's progress
 * token and a child of its trace, relays progress, is timed per server
 * (`measureUpstream`), and is closed when the client goes away. Before
 * the outcome is passed on, the selection and the tool are read again: a
 * tool no longer selected, approved under the same pin, or reached at the
 * same URL loses its outcome (ADR 0013 §2.5). The upstream answer becomes the client's by
 * `upstreamOutcomeOf`; a request for input, which the gateway does not
 * relay yet, ends the call with `-31007`. A request refused before its
 * tool is known is refused as the caller's admission would refuse it, so
 * a stopped person learns nothing of the virtual server's tools.
 */
export async function callTool(
  context: McpRequestContext,
): Promise<McpOutcome | { readonly forward: McpForward }> {
  const params = toolCallParamsSchema.safeParse(context.message.params);
  if (!params.success) {
    return admittedOr(context, {
      code: mcpErrorCodes.invalidParams,
      message: "tools/call needs params.name as a string and params.arguments, when sent, as an object.",
      data: { reason: "invalid_params" },
    });
  }
  const { name: exposedName, arguments: args = {}, _meta: meta } = params.data;
  const found = await withTenantTransaction(context, (transaction) =>
    findSelectedTool(transaction, { virtualServerId: context.virtualServer.id, exposedName }),
  );
  if (found === undefined) return admittedOr(context, unknownTool(exposedName));
  const { selected, tool } = found;
  if (tool === undefined) return admittedOr(context, toolUnavailable(exposedName));
  const audited = auditedToolCallOf(context, { exposedName, selected, tool });
  const call: ToolCallRequest = {
    exposedName,
    tool,
    arguments: args,
    ...(meta.progressToken === undefined ? {} : { progressToken: meta.progressToken }),
  };

  // 1. Authorisation. A server's tools are served while its last full listing is at most two check intervals old (ADR 0002 §4.4).
  const checkedBefore = new Date(Date.now() - 2 * context.config.definitionChecks.interval);
  const { decision, error: denied } = await authorizeToolCall(
    context,
    call,
    toolRefusalOf(exposedName, selected, tool, checkedBefore),
  );
  if (denied !== undefined) return recordToolCall(context, { call: audited, decision, error: denied });
  const inputSchema = tool.approvedDefinition?.["inputSchema"];
  let paramHeaders: Record<string, string>;
  try {
    paramHeaders = paramHeadersOf(inputSchema, args, context.paramHeaders);
  } catch (error) {
    if (!isFundusError(error) || error.code !== "tool_header_annotation_invalid") throw error;
    // Nobody refused the call: the gateway cannot check it, a failure under its decision (ADR 0022 §2).
    return recordToolCall(context, { call: audited, decision, error: schemaUnusable(exposedName) });
  }
  let checked: Awaited<ReturnType<typeof argumentErrorsOf>>;
  try {
    checked = await argumentErrorsOf({ hash: tool.approvedDefinitionHash ?? "", inputSchema }, args);
  } catch (cause) {
    context.logger.error("argument check failed", { toolId: tool.toolId, reason: reasonOf(cause) });
    return recordToolCall(context, { call: audited, decision, error: internalFailure() });
  }
  if ("unusable" in checked) {
    context.logger.warn("pinned input schema unusable", { toolId: tool.toolId, reason: checked.unusable });
    return recordToolCall(context, { call: audited, decision, error: schemaUnusable(exposedName) });
  }
  const invalid = "timedOut" in checked ? undefined : checked.paths;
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
    return recordToolCall(context, { call: audited, decision: refused(decision, "invalid_request"), error });
  }
  // 2. Credential injection (FUN-77, FUN-82).
  const credential = await credentialHeadersOf(context, call);
  if ("error" in credential) {
    return recordToolCall(context, {
      call: audited,
      decision: refused(decision, "connection_missing"),
      error: credential.error,
    });
  }

  // The `in_flight` record, before the first upstream request (ADR 0002 §8.1).
  let record: OpenCallRecord;
  try {
    record = await openCallRecord(context, { call: audited, decision });
  } catch (cause) {
    context.logger.error("tool call not recorded", { reason: reasonOf(cause) });
    // No upstream request follows: a dynamic secret's lease ends here.
    await credential.release();
    return { error: notRecorded(false) };
  }

  // 3. Forward, while the answer streams; nothing of the answer that repeats the credential reaches the client.
  const echoes = echoesOf(credential.headers);
  return {
    forward: async (stream) => {
      const started = performance.now();
      let upstreamDurationMs: number | undefined;
      try {
        let outcome: McpOutcome;
        try {
          // A dynamic secret's lease ends with the upstream call (ADR 0029 §3).
          const answer = await measureUpstream(
            context.telemetry,
            { serverId: tool.serverId, method: "tools/call" },
            () =>
              context.upstream.callTool(
                { url: tool.serverUrl, connectionScope: context.caller.tenantId },
                {
                  name: tool.name,
                  arguments: args,
                  paramHeaders,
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
          ).finally(() => credential.release());
          upstreamDurationMs = Math.round(performance.now() - started);
          outcome =
            answer.result !== undefined && nestingExceeds(answer.result, MAX_RESULT_NESTING)
              ? { error: unusableAnswer(exposedName) }
              : upstreamOutcomeOf(answer, exposedName);
        } catch (error) {
          upstreamDurationMs = Math.round(performance.now() - started);
          if (stream.signal.aborted) return await cancelled(context, record, upstreamDurationMs);
          outcome = { error: upstreamFailureOf(error, exposedName) };
          // The target refused the person's token: renewed on the next call, and the person learns how to reconnect.
          if (outcome.error.data?.["reason"] === upstreamErrorCodes.unauthorized && credential.rejected) {
            await credential.rejected();
            outcome = { error: connectionMissing(context, call, "connection_rejected") };
          }
          context.logger.warn("tool call failed upstream", {
            toolId: tool.toolId,
            reason: String(outcome.error.data?.["reason"]),
          });
        }
        outcome = withoutEchoedCredential(await finalOutcomeOf(context, call, outcome), echoes, exposedName);
        if ("error" in outcome && outcome.error.data?.["reason"] === "credential_echoed") {
          context.logger.warn("tool call answer repeated its credential", { toolId: tool.toolId });
        }
        // A client that went away while the result was checked never gets it: the call is `cancelled`.
        if (stream.signal.aborted) return await cancelled(context, record, upstreamDurationMs);
        // 5. Audit record and event (FUN-78), before the outcome reaches the client: an outcome the
        // gateway refused (input request, a tool changed or stopped meanwhile) is a denied call (ADR 0003 §2).
        const reason = "error" in outcome ? refusalReasonOf(outcome.error) : undefined;
        const recorded = await finishToolCall(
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
        return recorded ? outcome : { error: notRecorded(true) };
      } catch (cause) {
        if (stream.signal.aborted) return await cancelled(context, record, upstreamDurationMs);
        // The upstream request may have run: the call is `unknown`, and the client must check before repeating it.
        context.logger.error("tool call failed after its forward", {
          toolId: tool.toolId,
          reason: reasonOf(cause),
        });
        const recorded = await finishToolCall(context, record, {
          outcome: "unknown",
          errorCode: mcpErrorCodes.internalError,
          ...(upstreamDurationMs === undefined ? {} : { upstreamDurationMs }),
        });
        return { error: recorded ? mayHaveRun() : notRecorded(true) };
      }
    },
  };
}

/** Finalises the record of a call whose client went away; the answer reaches nobody. */
async function cancelled(
  context: McpRequestContext,
  record: OpenCallRecord,
  upstreamDurationMs: number | undefined,
): Promise<McpOutcome> {
  context.logger.info("tool call cancelled by the client", { auditRecordId: record.id });
  await finishToolCall(context, record, {
    outcome: "cancelled",
    ...(upstreamDurationMs === undefined ? {} : { upstreamDurationMs }),
  });
  return { error: mayHaveRun() };
}

/**
 * Writes the final state of an `in_flight` record with the call's one
 * event under `decision`: the one the call was admitted under, or `denied`
 * by a refusal after the upstream request (ADR 0003 §1). `false` when it could not be
 * written: the client is then told the call may have run, and the record
 * is left `in_flight` for the sweeper (ADR 0002 §8.5).
 */
async function finishToolCall(
  context: McpRequestContext,
  record: OpenCallRecord,
  ending: CallEnding,
  decision: CallDecision = record.decision,
): Promise<boolean> {
  try {
    await finishCallRecord(context, { record, decision, ending });
    return true;
  } catch (cause) {
    context.logger.error("tool call not recorded", { reason: reasonOf(cause) });
    return false;
  }
}

/**
 * The outcome the client gets: none of the old server's answer, result or
 * error, once the tool is no longer selected under its name, approved
 * under the same pin and approval, or reached at the same URL (ADR 0013
 * §2.5; a new URL withdraws the approval, ADR 0009 §4, and approving it
 * again must not release an answer of the old one); none either once
 * SpiceDB no longer admits the caller to the tool (`readmissionRefusalOf`:
 * a kill switch, a revoked grant or a stop that took effect meanwhile); and never a request
 * for input, which the gateway does not relay yet (`-31007`, ADR 0002
 * §5.1).
 */
async function finalOutcomeOf(
  context: McpRequestContext,
  call: ToolCallRequest,
  outcome: McpOutcome,
): Promise<McpOutcome> {
  const now = await withTenantTransaction(context, (transaction) =>
    findSelectedTool(transaction, {
      virtualServerId: context.virtualServer.id,
      exposedName: call.exposedName,
    }),
  );
  if (now === undefined || now.selected.toolId !== call.tool.toolId)
    return { error: unknownTool(call.exposedName) };
  if (now.tool === undefined) return { error: toolUnavailable(call.exposedName) };
  const refusal = toolRefusalOf(
    call.exposedName,
    now.selected,
    samePin(call.tool, now.tool) ? now.tool : { ...now.tool, status: "changed" },
  );
  if (refusal !== undefined) return { error: refusal };
  const withdrawn = await readmissionRefusalOf(context, now.tool);
  if (withdrawn !== undefined) return { error: withdrawn };
  if ("result" in outcome && outcome.result["resultType"] === "input_required") {
    return { error: inputRefused(call.exposedName) };
  }
  return outcome;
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
 * authorisation decided (ADR 0003 §2).
 */
function refused(decision: ToolCallDecision, reason: ToolCallDecision["reason"]): ToolCallDecision {
  return { ...decision, decision: "denied", reason };
}

/** `error`, unless the caller is not admitted to the gateway at all: then that refusal (`admitCaller`). */
async function admittedOr(context: McpRequestContext, error: JsonRpcErrorObject): Promise<McpOutcome> {
  return { error: (await admitCaller(context, context.message.method)) ?? error };
}

/** Deepest nesting of a tool result the gateway passes on; JSON.stringify fails far deeper. */
const MAX_RESULT_NESTING = 512;

/** `-31005`: an answer nested too deep to pass on, like any malformed answer (ADR 0017 §4.4). */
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
 * gateway cannot check arguments or headers against it (ADR 0017 §3).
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
