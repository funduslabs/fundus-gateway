import { attempt, err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import { UPSTREAM_ERROR_CODES } from "@fundusstack/mcp-gateway-upstream";
import { measureUpstream } from "../../../services/measureUpstream.ts";
import { requestErrorOfUpstream } from "../../../errors/requestErrorOfUpstream.ts";
import { requestErrorOf } from "../../../errors/requestErrorOf.ts";
import type { IMcpOutcome } from "../interfaces/IMcpOutcome.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import type { IMcpStream } from "../../../interfaces/IMcpStream.ts";
import type { IToolCallForwarding } from "../interfaces/IToolCallForwarding.ts";
import { nestingExceeds } from "./nestingExceeds.ts";
import { upstreamOutcomeOf } from "./upstreamOutcomeOf.ts";
import { upstreamFailureOf } from "./upstreamFailureOf.ts";
import { connectionMissing } from "./connectionMissing.ts";
import { notRecorded } from "./notRecorded.ts";
import { repeatsCredential } from "../../../services/repeatsCredential.ts";
import { errorFieldsOf } from "../../../services/errorFieldsOf.ts";
import { passedOn } from "./passedOn.ts";
import { cancelled } from "./cancelled.ts";
import { finishToolCall } from "./finishToolCall.ts";
import { MAX_RESULT_NESTING } from "../constants/MAX_RESULT_NESTING.ts";
import { unusableAnswer } from "./unusableAnswer.ts";
import { mayHaveRun } from "./mayHaveRun.ts";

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
  const { call, record, decision, credential, paramHeaders, echoes } = forwarding;
  const { tool, exposedName, arguments: args } = call;
  const started = performance.now();
  let upstreamDurationMs: number | undefined;
  const forwarded = await attempt(async (): Promise<IResult<IMcpOutcome, RequestError>> => {
    // A dynamic secret's lease ends with the upstream call.
    const answered = await attempt(() =>
      measureUpstream(context.telemetry, { method: "tools/call" }, () =>
        context.upstream.callTool(
          { url: tool.serverUrl, tenantId: context.caller.tenantId },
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
      ),
    );
    // The secret sources still throw (FUN-261).
    const released = await attempt(() => credential.release());
    upstreamDurationMs = Math.round(performance.now() - started);
    if (!answered.isOk) return err(requestErrorOf(answered.error));
    if (!released.isOk) return err(requestErrorOf(released.error));
    const answer = answered.value;
    let outcome: IMcpOutcome;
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
      if (outcome.error.data?.["reason"] === UPSTREAM_ERROR_CODES.unauthorized && credential.rejected) {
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
    errorCode: MCP_ERROR_CODES.internalError,
    ...(upstreamDurationMs === undefined ? {} : { upstreamDurationMs }),
  });
  return { error: finished ? mayHaveRun() : notRecorded(true) };
}
