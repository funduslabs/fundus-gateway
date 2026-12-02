import { mcpErrorCodes } from "@funduslabs/mcp-gateway-contracts";
import { findCallableTool } from "../../servers/index.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import { measureUpstream } from "../../../shared/upstream/measureUpstream.ts";
import type { McpForward } from "../interfaces/McpForward.ts";
import type { McpOutcome } from "../interfaces/McpOutcome.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";
import type { ToolCallRequest } from "../interfaces/ToolCallRequest.ts";
import { toolRefusalOf, toolUnavailable } from "../mappers/toolRefusalOf.ts";
import { inputRefused, upstreamOutcomeOf } from "../mappers/upstreamOutcomeOf.ts";
import { upstreamFailureOf } from "../mappers/upstreamFailureOf.ts";
import { toolCallParamsSchema } from "../schemas/toolCallParamsSchema.ts";
import { argumentErrorsOf } from "./argumentErrorsOf.ts";
import { authorizeToolCall } from "./authorizeToolCall.ts";
import { credentialHeadersOf } from "./credentialHeadersOf.ts";
import { paramHeadersOf } from "./paramHeadersOf.ts";
import { recordToolCall } from "./recordToolCall.ts";

/**
 * `tools/call` (ADR 0002 §2.6, ADR 0017): the exposed name is looked up
 * among the virtual server's selected tools, never split (`-32602` when it
 * is not one); the tool and its server are read in PostgreSQL and must be
 * available (`toolRefusalOf`); then the call path runs in its fixed order:
 * authorisation, `Mcp-Param-*` headers and arguments against the pinned
 * input schema, credential, forward, audit. The forward runs while the
 * answer streams: the upstream request carries the client's progress
 * token and a child of its trace, relays progress, is timed per server
 * (`measureUpstream`), and is closed when the client goes away. Before a result is passed on, the tool's status is
 * read again: a tool no longer approved loses its result (`-31002`, ADR
 * 0013 §2.5). The upstream answer becomes the client's by
 * `upstreamOutcomeOf`; a request for input, which the gateway does not
 * relay yet, ends the call with `-31007`.
 */
export async function callTool(
  context: McpRequestContext,
): Promise<McpOutcome | { readonly forward: McpForward }> {
  const params = toolCallParamsSchema.safeParse(context.message.params);
  if (!params.success) {
    return {
      error: {
        code: mcpErrorCodes.invalidParams,
        message: "tools/call needs params.name as a string and params.arguments, when sent, as an object.",
        data: { reason: "invalid_params" },
      },
    };
  }
  const { name: exposedName, arguments: args = {}, _meta: meta } = params.data;
  const selected = context.virtualServer.attributes.tools.find((tool) => tool.exposedName === exposedName);
  if (selected === undefined) {
    return {
      error: {
        code: mcpErrorCodes.invalidParams,
        message: `Unknown tool: ${exposedName}.`,
        data: { reason: "unknown_tool" },
      },
    };
  }
  const tool = await withTenantTransaction(context, (transaction) =>
    findCallableTool(transaction, selected.toolId),
  );
  if (tool === undefined) return { error: toolUnavailable(exposedName) };
  // A server's tools are served while its last full listing is at most two check intervals old (ADR 0002 §4.4).
  const checkedBefore = new Date(Date.now() - 2 * context.config.definitionChecks.interval);
  const refusal = toolRefusalOf(exposedName, selected, tool, checkedBefore);
  if (refusal !== undefined) return { error: refusal };
  const call: ToolCallRequest = {
    exposedName,
    tool,
    arguments: args,
    ...(meta.progressToken === undefined ? {} : { progressToken: meta.progressToken }),
  };

  // 1. Authorisation (FUN-76).
  const denied = await authorizeToolCall(context, call);
  if (denied !== undefined) {
    await recordToolCall(context, call, { error: denied });
    return { error: denied };
  }
  const inputSchema = tool.approvedDefinition?.["inputSchema"];
  const paramHeaders = paramHeadersOf(inputSchema, args, context.paramHeaders);
  const invalid = argumentErrorsOf({ hash: tool.approvedDefinitionHash ?? "", inputSchema }, args);
  if (invalid.length > 0) {
    const error = {
      code: mcpErrorCodes.invalidParams,
      message: `The arguments of ${exposedName} do not match its input schema at ${invalid.map((path) => (path === "" ? "/" : path)).join(", ")}.`,
      data: { reason: "invalid_arguments", paths: invalid },
    };
    await recordToolCall(context, call, { error });
    return { error };
  }
  // 2. Credential injection (FUN-77).
  const credential = await credentialHeadersOf(context, call);
  if ("error" in credential) {
    await recordToolCall(context, call, credential);
    return credential;
  }

  // 3. Forward, while the answer streams.
  return {
    forward: async (stream) => {
      let outcome: McpOutcome;
      try {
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
                      onProgress: (progress) => stream.notify("notifications/progress", progress),
                    }),
              },
              { headers: credential.headers, trace: context.trace, signal: stream.signal },
            ),
        );
        outcome = upstreamOutcomeOf(answer, exposedName);
      } catch (error) {
        if (stream.signal.aborted) {
          context.logger.info("tool call cancelled by the client", { toolId: tool.toolId });
          await recordToolCall(context, call, undefined);
          return { error: upstreamFailureOf(error, exposedName) };
        }
        outcome = { error: upstreamFailureOf(error, exposedName) };
        context.logger.warn("tool call failed upstream", {
          toolId: tool.toolId,
          reason: String(outcome.error.data?.["reason"]),
        });
      }
      outcome = await finalOutcomeOf(context, call, selected, outcome);
      // 4. Audit record and event (FUN-78).
      await recordToolCall(context, call, outcome);
      return outcome;
    },
  };
}

/**
 * The outcome the client gets: a result only while the tool is still
 * approved with the same pin (ADR 0013 §2.5), and never a request for
 * input, which the gateway does not relay yet (`-31007`, ADR 0002 §5.1).
 */
async function finalOutcomeOf(
  context: McpRequestContext,
  call: ToolCallRequest,
  selected: { readonly toolId: string; readonly serverId: string },
  outcome: McpOutcome,
): Promise<McpOutcome> {
  if ("error" in outcome) return outcome;
  const now = await withTenantTransaction(context, (transaction) =>
    findCallableTool(transaction, selected.toolId),
  );
  if (now === undefined) return { error: toolUnavailable(call.exposedName) };
  // Another pin, approval or URL than the call was admitted under counts as a change: a new URL withdraws
  // the approval (ADR 0009 §4), and approving it again must not release an answer of the old one.
  const pinned =
    now.approvedDefinitionHash === call.tool.approvedDefinitionHash &&
    now.approvedAt?.getTime() === call.tool.approvedAt?.getTime() &&
    now.serverUrl === call.tool.serverUrl;
  const refusal = toolRefusalOf(call.exposedName, selected, pinned ? now : { ...now, status: "changed" });
  if (refusal !== undefined) return { error: refusal };
  if (outcome.result["resultType"] === "input_required") return { error: inputRefused(call.exposedName) };
  return outcome;
}
