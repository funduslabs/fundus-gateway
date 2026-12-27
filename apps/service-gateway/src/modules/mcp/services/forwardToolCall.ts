import { attempt, err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IUpstreamError } from "../../../interfaces/IUpstreamError.ts";
import type { IUpstreamOutcome } from "../../../interfaces/IUpstreamOutcome.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import { UPSTREAM_ERROR_CODES } from "../../../constants/UPSTREAM_ERROR_CODES.ts";
import { requestErrorOfUpstream } from "../../../errors/requestErrorOfUpstream.ts";
import { requestErrorOf } from "../../../errors/requestErrorOf.ts";
import type { IMcpOutcome } from "../interfaces/IMcpOutcome.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import type { IMcpStream } from "../../../interfaces/IMcpStream.ts";
import type { IToolCallForwarding } from "../interfaces/IToolCallForwarding.ts";
import type { IUpstreamToolAnswer } from "../interfaces/IUpstreamToolAnswer.ts";
import { nestingExceeds } from "./nestingExceeds.ts";
import { upstreamOutcomeOf } from "./upstreamOutcomeOf.ts";
import { upstreamFailureOf } from "./upstreamFailureOf.ts";
import { connectionMissing } from "./connectionMissing.ts";
import { notRecorded } from "./notRecorded.ts";
import { errorFieldsOf } from "../../../services/errorFieldsOf.ts";
import { passedOn } from "./passedOn.ts";
import { cancelled } from "./cancelled.ts";
import { finishToolCall } from "./finishToolCall.ts";
import { MAX_RESULT_NESTING } from "../constants/MAX_RESULT_NESTING.ts";
import { unusableAnswer } from "./unusableAnswer.ts";
import { mayHaveRun } from "./mayHaveRun.ts";
import { askUpstreamTool } from "./askUpstreamTool.ts";

/**
 * The forward of an admitted call while its answer streams (step 3 of
 * `callTool`): the upstream request, the release of its credential, and the
 * outcome passed on (`passedOn`); a failure after the request may have run
 * ends the call as `unknown`.
 *
 * @param context - The MCP request's context with the upstream client, caller and trace.
 * @param forwarding - The call, its open record, decision, credential, `Mcp-Param-*` headers and secrets not to repeat.
 * @param stream - The client's event stream, which relays progress and aborts when the client goes away.
 * @returns The outcome the client gets; a failure after the request becomes a `-32603` error outcome.
 */
export async function forwardToolCall(
  context: IMcpRequestContext,
  forwarding: IToolCallForwarding,
  stream: IMcpStream,
): Promise<IMcpOutcome> {
  const asked = await attempt(() => askUpstreamTool(context, forwarding, stream));
  const upstreamDurationMs = asked.isOk ? asked.value.upstreamDurationMs : undefined;
  const forwarded = asked.isOk
    ? await attempt(() => answeredOutcomeOf(context, { forwarding, stream, asked: asked.value }))
    : asked;
  const settled = forwarded.isOk ? forwarded.value : err(requestErrorOf(forwarded.error));
  if (settled.isOk) return settled.value;
  const failure = settled.error;
  if (stream.signal.aborted) return cancelled(context, forwarding.record, upstreamDurationMs);
  // The upstream request may have run: the call is `unknown`, and the client must check before repeating it.
  context.logger.error("tool call failed after its forward", {
    toolId: forwarding.call.tool.toolId,
    ...errorFieldsOf(failure.cause ?? failure),
  });
  const finished = await finishToolCall(context, {
    record: forwarding.record,
    ending: {
      outcome: "unknown",
      errorCode: MCP_ERROR_CODES.internalError,
      ...(upstreamDurationMs === undefined ? {} : { upstreamDurationMs }),
    },
  });
  return { error: finished ? mayHaveRun() : notRecorded(true) };
}

/**
 * The outcome of the upstream answer, passed on to the client (`passedOn`); a call whose client went away is
 * `cancelled`.
 *
 * @param context - The MCP request's context.
 * @param input - The forwarding, the client's stream and the upstream answer.
 * @returns The outcome the client gets, or an error when the request or the gateway failed.
 */
async function answeredOutcomeOf(
  context: IMcpRequestContext,
  input: {
    readonly forwarding: IToolCallForwarding;
    readonly stream: IMcpStream;
    readonly asked: IUpstreamToolAnswer;
  },
): Promise<IResult<IMcpOutcome, IRequestError>> {
  const { forwarding, stream } = input;
  const { answered, upstreamDurationMs } = input.asked;
  if (!answered.isOk) return answered;
  const answer = answered.value;
  const { call, record, decision, echoes } = forwarding;
  const passed = { call, record, decision, echoes, stream, upstreamDurationMs };
  if (answer.isOk)
    return passedOn(context, { ...passed, answer: resultOutcomeOf(answer.value, call.exposedName) });
  if (stream.signal.aborted) return ok(await cancelled(context, record, upstreamDurationMs));
  const failed = await failureOutcomeOf(context, forwarding, answer.error);
  if (!failed.isOk) return failed;
  return passedOn(context, { ...passed, answer: failed.value });
}

/**
 * The outcome of an upstream result; one nested deeper than the gateway passes on is unusable.
 *
 * @param answer - The upstream client's outcome.
 * @param exposedName - The name the client called the tool by.
 * @returns The outcome of the result.
 */
function resultOutcomeOf(answer: IUpstreamOutcome, exposedName: string): IMcpOutcome {
  return answer.result !== undefined && nestingExceeds(answer.result, MAX_RESULT_NESTING)
    ? { error: unusableAnswer(exposedName) }
    : upstreamOutcomeOf(answer, exposedName);
}

/**
 * The outcome of a failed upstream request; a target that refused the person's token marks it for renewal.
 *
 * @param context - The MCP request's context.
 * @param forwarding - The call and its credential.
 * @param failure - The upstream client's error.
 * @returns The error outcome, or an error when the request could not be built or the token not be marked.
 */
async function failureOutcomeOf(
  context: IMcpRequestContext,
  forwarding: IToolCallForwarding,
  failure: IUpstreamError,
): Promise<IResult<{ readonly error: IJsonRpcErrorObject }, IRequestError>> {
  // A request the upstream client could not build is a failure of the gateway.
  if (failure.code === "internal") return err(requestErrorOfUpstream(failure));
  const { call, credential } = forwarding;
  let outcome: { readonly error: IJsonRpcErrorObject } = {
    error: upstreamFailureOf({ ...failure, code: failure.code }, call.exposedName),
  };
  // The target refused the person's token: renewed on the next call, and the person learns how to reconnect.
  if (outcome.error.data?.["reason"] === UPSTREAM_ERROR_CODES.unauthorized && credential.rejected) {
    const marked = await credential.rejected();
    if (!marked.isOk) return marked;
    outcome = { error: connectionMissing(context, call, "connection_rejected") };
  }
  context.logger.warn("tool call failed upstream", {
    toolId: call.tool.toolId,
    reason: String(outcome.error.data?.["reason"]),
  });
  return ok(outcome);
}
