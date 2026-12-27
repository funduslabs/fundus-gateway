import { attempt, err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IBodyReading } from "../interfaces/IBodyReading.ts";
import type { IExchangeAnswer } from "../interfaces/IExchangeAnswer.ts";
import type { IExchangeJsonRpcArgs } from "../interfaces/IExchangeJsonRpcArgs.ts";
import type { IFailureMapper } from "../interfaces/IFailureMapper.ts";
import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";
import type { IUpstreamOutcome } from "../interfaces/IUpstreamOutcome.ts";
import { upstreamAnswerOf } from "./upstreamAnswerOf.ts";
import { discardBody } from "./discardBody.ts";
import { sendFollowingRedirects } from "./sendFollowingRedirects.ts";
import { upstreamError } from "../errors/upstreamError.ts";

/** A session id as the protocol allows it: visible ASCII only. */
const SESSION_ID = /^[\x21-\x7e]{1,1024}$/u;

/**
 * The answer with the HTTP status of its response and the session a legacy server set.
 *
 * @param outcome - The `result` or JSON-RPC `error` answering the request.
 * @param response - The final response.
 * @returns The answer.
 */
function answerWith(outcome: IUpstreamOutcome, response: Response): IExchangeAnswer {
  const sessionId = response.headers.get("mcp-session-id");
  return {
    outcome,
    status: response.status,
    ...(sessionId !== null && SESSION_ID.test(sessionId) ? { sessionId } : {}),
  };
}

/**
 * The upstream error of what a request failed with: an abort, a broken stream.
 *
 * @param error - What the request failed with.
 * @param input - The request: the caller's cancellation, its limits and its URL.
 * @param timeout - The signal of the request's timeout.
 * @returns `upstream_cancelled`, `upstream_timed_out` or `upstream_unreachable`.
 */
function failureOf(error: unknown, input: IExchangeJsonRpcArgs, timeout: AbortSignal): IUpstreamError {
  if (input.signal?.aborted === true)
    return upstreamError({ code: "upstream_cancelled", detail: "The upstream request was cancelled." });
  if (timeout.aborted) {
    return upstreamError({
      code: "upstream_timed_out",
      detail: "The upstream server did not answer in time.",
      details: { timeoutMs: input.limits.timeoutMs },
    });
  }
  return upstreamError({
    code: "upstream_unreachable",
    detail: "The upstream server could not be reached.",
    details: { origin: input.url.origin },
    cause: error,
  });
}

/**
 * Sends one JSON-RPC request to an upstream server over Streamable HTTP
 * and returns its answer: the `result` or JSON-RPC `error` with the
 * request's id, from a JSON body or from a `text/event-stream`, where
 * `notifications/progress` for the request's progress token is handed to
 * `onProgress` and every other message is dropped, with the HTTP status of
 * the response and the `Mcp-Session-Id` a legacy server set.
 * Redirects are followed only as `307`/`308` to the server's own origin, at
 * most 3 times, each hop sent as a request of its own, so the way out checks
 * its address again. The timeout covers the whole request; the answer must
 * stay below the size limit, counted on the decoded bytes. Cancelling ends
 * the request, and a cancelled request never returns an answer. Fails with
 * an upstream error code.
 *
 * @param input - The checked URL, the sender, the JSON-RPC message, the limits and the caller's cancellation.
 * @returns The `result` or JSON-RPC `error` answering the request with its status and session, or the upstream
 *   error of why there is none.
 */
export async function exchangeJsonRpc(
  input: IExchangeJsonRpcArgs,
): Promise<IResult<IExchangeAnswer, IUpstreamError>> {
  const timeout = AbortSignal.timeout(input.limits.timeoutMs);
  const signal = input.signal === undefined ? timeout : AbortSignal.any([timeout, input.signal]);
  const body = JSON.stringify({ jsonrpc: "2.0", ...input.message });
  const failure: { error?: IUpstreamError } = {};
  const record: IBodyReading["record"] = (error) => {
    failure.error ??= error;
  };
  const fail: IFailureMapper = (thrown) => failure.error ?? failureOf(thrown, input, timeout);
  const response = await sendFollowingRedirects({ input, body, signal, fail });
  if (!response.isOk) return response;
  // Reading the body rejects when its stream breaks or the request is aborted.
  const answered = await attempt(() =>
    upstreamAnswerOf(input, response.value, { signal, failure, record, fail }),
  );
  const outcome: IResult<IUpstreamOutcome, IUpstreamError> = !answered.isOk
    ? err(fail(answered.error))
    : answered.value.isOk && signal.aborted
      ? err(fail(signal.reason))
      : answered.value;
  if (!outcome.isOk) {
    discardBody(response.value);
    return outcome;
  }
  return ok(answerWith(outcome.value, response.value));
}
