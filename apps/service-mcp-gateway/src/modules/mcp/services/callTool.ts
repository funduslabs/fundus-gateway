import { type IResult, ok } from "@fundusstack/core";
import type { IRequestError } from "@fundusstack/server";
import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import { openCallRecord } from "../../../services/openCallRecord.ts";
import type { IMcpForward } from "../interfaces/IMcpForward.ts";
import type { IMcpOutcome } from "../interfaces/IMcpOutcome.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import type { IToolCallRequest } from "../interfaces/IToolCallRequest.ts";
import type { IToolCallForwarding } from "../interfaces/IToolCallForwarding.ts";
import type { IAuditedCall } from "../../../interfaces/IAuditedCall.ts";
import { checkToolCallInput } from "./checkToolCallInput.ts";
import { auditedToolCallOf } from "./auditedToolCallOf.ts";
import { toolRefusalOf } from "./toolRefusalOf.ts";
import { toolUnavailable } from "./toolUnavailable.ts";
import { toolCallParamsSchema } from "../schemas/toolCallParamsSchema.ts";
import { authorizeToolCall } from "./authorizeToolCall.ts";
import { credentialHeadersOf } from "./credentialHeadersOf.ts";
import { notRecorded } from "./notRecorded.ts";
import { recordToolCall } from "./recordToolCall.ts";
import { echoesOf } from "../../../services/echoesOf.ts";
import { errorFieldsOf } from "../../../services/errorFieldsOf.ts";
import { forwardToolCall } from "./forwardToolCall.ts";
import { selectedToolOf } from "./selectedToolOf.ts";
import { refused } from "./refused.ts";
import { admittedOr } from "./admittedOr.ts";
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
): Promise<IResult<IMcpOutcome | { readonly forward: IMcpForward }, IRequestError>> {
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
  const call: IToolCallRequest = {
    exposedName,
    tool,
    arguments: args,
    ...(meta.progressToken === undefined ? {} : { progressToken: meta.progressToken }),
  };
  return callSelectedTool(context, call, selected);
}

/**
 * The call path of a call whose tool is selected and stored: authorisation, the check of its input, its credential,
 * its `in_flight` record and its forward.
 *
 * @param context - The MCP request's context.
 * @param call - The call with its exposed name, tool and arguments.
 * @param selected - The tool and server IDs the virtual server selected.
 * @returns The outcome of a call that ends before the forward, the forward that streams the answer, or an error.
 */
async function callSelectedTool(
  context: IMcpRequestContext,
  call: IToolCallRequest,
  selected: { readonly toolId: string; readonly serverId: string },
): Promise<IResult<IMcpOutcome | { readonly forward: IMcpForward }, IRequestError>> {
  const { exposedName, tool } = call;
  const audited = auditedToolCallOf(context, { exposedName, selected, tool });
  // 1. Authorisation. A server's tools are served while its last full listing is at most two check intervals old.
  const checkedBefore = new Date(Date.now() - 2 * context.config.definitionChecks.interval);
  const authorized = await authorizeToolCall(
    context,
    call,
    toolRefusalOf({ exposedName, selected, tool, checkedBefore }),
  );
  if (!authorized.isOk) return authorized;
  const { decision, error: denied } = authorized.value;
  if (denied !== undefined)
    return ok(await recordToolCall(context, { call: audited, decision, error: denied }));
  const checked = await checkToolCallInput(context, call, decision);
  if (!checked.isOk) return checked;
  if ("error" in checked.value) return ok(await recordToolCall(context, { call: audited, ...checked.value }));
  // 2. Credential injection (FUN-77, FUN-82).
  const credential = await credentialHeadersOf(context, call);
  if ("error" in credential) {
    const refusal = { decision: refused(decision, "connection_missing"), error: credential.error };
    return ok(await recordToolCall(context, { call: audited, ...refusal }));
  }
  const forwarding = { call, decision, credential, paramHeaders: checked.value.paramHeaders };
  return ok(await forwardOf(context, audited, forwarding));
}

/**
 * Opens the `in_flight` record before the first upstream request and returns the forward that streams the answer.
 *
 * @param context - The MCP request's context.
 * @param audited - The call as the audit records it.
 * @param forwarding - The call, its decision, credential and `Mcp-Param-*` headers.
 * @returns The forward, or `-32603` when the record could not be opened.
 */
async function forwardOf(
  context: IMcpRequestContext,
  audited: IAuditedCall,
  forwarding: Omit<IToolCallForwarding, "record" | "echoes">,
): Promise<IMcpOutcome | { readonly forward: IMcpForward }> {
  const { decision, credential } = forwarding;
  // The `in_flight` record, before the first upstream request.
  const opened = await openCallRecord(context, { call: audited, decision });
  if (!opened.isOk) {
    context.logger.error("tool call not recorded", errorFieldsOf(opened.error.cause ?? opened.error));
    // No upstream request follows: a dynamic secret's lease ends here.
    await credential.release();
    return { error: notRecorded(false) };
  }
  const record = opened.value;
  // 3. Forward, while the answer streams; nothing of the answer that repeats the credential reaches the client.
  const echoes = echoesOf(credential.headers);
  return { forward: (stream) => forwardToolCall(context, { ...forwarding, record, echoes }, stream) };
}
