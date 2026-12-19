import { attempt, attemptSync, err, type IResult, ok } from "@fundusstack/core";
import type { IBodyReading } from "../interfaces/IBodyReading.ts";
import type { IExchangeJsonRpcArgs } from "../interfaces/IExchangeJsonRpcArgs.ts";
import type { IFailureMapper } from "../interfaces/IFailureMapper.ts";
import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";
import type { IUpstreamOutcome } from "../interfaces/IUpstreamOutcome.ts";
import { readSseData } from "./readSseData.ts";
import { resourceMetadata } from "../constants/resourceMetadata.ts";
import { jsonRpcResponseSchema } from "../schemas/jsonRpcResponseSchema.ts";
import { upstreamError } from "./upstreamError.ts";

/** Most redirects followed for one request. */
const MAX_REDIRECTS = 3;

/** A `resource_metadata` parameter of a `WWW-Authenticate` challenge. */
const RESOURCE_METADATA = /resource_metadata="([^"]*)"/u;

/**
 * Sends one JSON-RPC request to an upstream server over Streamable HTTP
 * and returns its answer: the `result` or JSON-RPC `error` with the
 * request's id, from a JSON body or from a `text/event-stream`, where
 * `notifications/progress` for the request's progress token is handed to
 * `onProgress` and every other message is dropped.
 * Redirects are followed only as `307`/`308` to the server's own origin, at
 * most 3 times, each hop sent as a request of its own, so the way out checks
 * its address again. The timeout covers the whole request; the answer must
 * stay below the size limit, counted on the decoded bytes. Cancelling ends
 * the request, and a cancelled request never returns an answer. Fails with
 * an upstream error code.
 *
 * @param input - The checked URL, the sender, the JSON-RPC message, the limits and the caller's cancellation.
 * @returns The `result` or JSON-RPC `error` answering the request, or the upstream error of why there is none.
 */
export async function exchangeJsonRpc(
  input: IExchangeJsonRpcArgs,
): Promise<IResult<IUpstreamOutcome, IUpstreamError>> {
  const timeout = AbortSignal.timeout(input.limits.timeoutMs);
  const signal = input.signal === undefined ? timeout : AbortSignal.any([timeout, input.signal]);
  const body = JSON.stringify({ jsonrpc: "2.0", ...input.message });
  const failure: IBodyReading["failure"] = {};
  const fail: IFailureMapper = (thrown) => failure.error ?? failureOf(thrown, input, timeout);
  const response = await follow(input, body, signal, fail);
  if (!response.isOk) return response;
  // Reading the body rejects when its stream breaks or the request is aborted.
  const answered = await attempt(() => answerOf(input, response.value, { signal, failure, fail }));
  const outcome: IResult<IUpstreamOutcome, IUpstreamError> = !answered.isOk
    ? err(fail(answered.error))
    : answered.value.isOk && signal.aborted
      ? err(fail(signal.reason))
      : answered.value;
  if (!outcome.isOk) discard(response.value);
  return outcome;
}

/** Sends the request, following the redirects the gateway allows; returns the final response. */
async function follow(
  input: IExchangeJsonRpcArgs,
  body: string,
  signal: AbortSignal,
  fail: IFailureMapper,
): Promise<IResult<Response, IUpstreamError>> {
  let url = input.url;
  for (let hop = 0; ; hop += 1) {
    // `send` may still reject, e.g. on abort.
    const sent = await attempt(() =>
      input.send({ url, tenantId: input.tenantId, method: "POST", headers: input.headers, body, signal }),
    );
    if (!sent.isOk) return err(fail(sent.error));
    // An abort is the caller's cancellation or the timeout, whatever the transport made of it.
    if (!sent.value.isOk) return err(signal.aborted ? fail(signal.reason) : sent.value.error);
    const response = sent.value.value;
    const status = response.status;
    if (status < 300 || status > 399) return ok(response);
    // Not read: a redirect's body counts for no limit, so it is not received at all.
    discard(response);
    const location = response.headers.get("location");
    const target = location === null ? null : URL.parse(location, url);
    if (
      (status !== 307 && status !== 308) ||
      target === null ||
      target.protocol !== input.url.protocol ||
      target.origin !== input.url.origin ||
      target.username !== "" ||
      target.password !== "" ||
      hop >= MAX_REDIRECTS
    ) {
      return err(
        upstreamError(
          "upstream_redirect_refused",
          "The upstream server redirected to a target the gateway does not follow.",
          { status },
        ),
      );
    }
    target.hash = "";
    url = target;
  }
}

/** Drops the body of an answer that is not read, which ends its request. */
function discard(response: Response): void {
  void response.body?.cancel().catch(() => undefined);
}

/** The outcome of a final response, or the error it stands for. */
async function answerOf(
  input: IExchangeJsonRpcArgs,
  response: Response,
  reading: IBodyReading,
): Promise<IResult<IUpstreamOutcome, IUpstreamError>> {
  const { status } = response;
  const type = (response.headers.get("content-type") ?? "").split(";")[0]?.trim().toLowerCase();
  const succeeded = status >= 200 && status <= 299;
  if (status === 401) {
    discard(response);
    const challenge = response.headers.get("www-authenticate") ?? "";
    const metadataUrl = URL.parse(RESOURCE_METADATA.exec(challenge)?.[1] ?? "");
    const error = upstreamError("upstream_unauthorized", "The upstream server asks for a credential.");
    // Upstream-controlled, so kept beside the error and never in its details (`resourceMetadataOf`).
    if (
      metadataUrl !== null &&
      (metadataUrl.protocol === "https:" || metadataUrl.protocol === "http:") &&
      metadataUrl.username === "" &&
      metadataUrl.password === ""
    ) {
      resourceMetadata.set(error, metadataUrl.href);
    }
    return err(error);
  }
  if (succeeded && type === "text/event-stream") return await fromStream(input, response, reading);
  if (type === "application/json") {
    const text = await readText(limitedBody(input, response, reading.failure));
    if (reading.failure.error !== undefined) return err(reading.failure.error);
    // An error with id `null` (the server could not read the id) can only answer this request on an HTTP error.
    const outcome = outcomeOf(text, input.message.id, !succeeded);
    if (outcome !== undefined && (succeeded || outcome.error !== undefined)) return ok(outcome);
  } else {
    discard(response);
  }
  if (succeeded) {
    return err(
      upstreamError(
        "upstream_protocol_error",
        "The upstream server did not answer with a JSON-RPC response.",
        {
          status,
        },
      ),
    );
  }
  return err(
    upstreamError("upstream_http_error", `The upstream server answered with HTTP ${status}.`, { status }),
  );
}

/** The answer on an event stream; progress for the request is relayed, everything else dropped. */
async function fromStream(
  input: IExchangeJsonRpcArgs,
  response: Response,
  reading: IBodyReading,
): Promise<IResult<IUpstreamOutcome, IUpstreamError>> {
  try {
    for await (const data of readSseData(limitedBody(input, response, reading.failure))) {
      if (reading.signal.aborted) return err(reading.fail(reading.signal.reason));
      const message = attemptSync((): unknown => JSON.parse(data));
      if (!message.isOk) {
        return err(
          upstreamError("upstream_protocol_error", "The upstream server sent an event that is not JSON."),
        );
      }
      const parsed = message.value;
      if (!isObject(parsed) || parsed["jsonrpc"] !== "2.0") continue;
      if ("method" in parsed) {
        // A notification has no id; a request from the server is not part of this transport version and is dropped.
        if (parsed["method"] === "notifications/progress" && !("id" in parsed)) {
          relayProgress(input, parsed["params"]);
        }
        continue;
      }
      if (!("result" in parsed) && !("error" in parsed)) continue;
      const outcome = outcomeOf(data, input.message.id, false);
      if (outcome === undefined) {
        return err(
          upstreamError(
            "upstream_protocol_error",
            "The upstream server answered another request on the stream.",
          ),
        );
      }
      return ok(outcome);
    }
  } finally {
    discard(response);
  }
  if (reading.failure.error !== undefined) return err(reading.failure.error);
  return err(upstreamError("upstream_unreachable", "The upstream stream ended before its answer."));
}

/** Hands a progress notification to `onProgress` when it is well-formed and for this request's token. */
function relayProgress(input: IExchangeJsonRpcArgs, params: unknown): void {
  if (input.progressToken === undefined || !isObject(params)) return;
  if (params["progressToken"] !== input.progressToken || typeof params["progress"] !== "number") return;
  input.onProgress?.(params);
}

/**
 * The outcome in a JSON-RPC response to `id`, else `undefined`: exactly
 * one of `result` and `error`; an error with id `null` only with `isNullIdAllowed`.
 */
function outcomeOf(text: string, id: string, isNullIdAllowed: boolean): IUpstreamOutcome | undefined {
  const read = attemptSync((): unknown => JSON.parse(text));
  if (!read.isOk) return undefined;
  const parsed = read.value;
  if (!isObject(parsed) || "method" in parsed || "result" in parsed === "error" in parsed) return undefined;
  const response = jsonRpcResponseSchema.safeParse(parsed);
  if (!response.success) return undefined;
  if ("result" in response.data)
    return response.data.id === id ? { result: response.data.result } : undefined;
  return response.data.id === id || (isNullIdAllowed && response.data.id === null)
    ? { error: response.data.error }
    : undefined;
}

/**
 * The body, decoded by `send` as `fetch` decodes it. It ends early, with the
 * error in `failure`, once its bytes exceed the limit or the budget.
 */
async function* limitedBody(
  input: IExchangeJsonRpcArgs,
  response: Response,
  failure: IBodyReading["failure"],
): AsyncGenerator<Uint8Array> {
  if (response.body === null) return;
  const { budget } = input;
  const maxBytes = Math.min(input.limits.maxResponseBytes, budget?.remaining ?? Number.POSITIVE_INFINITY);
  let total = 0;
  for await (const chunk of response.body) {
    total += chunk.length;
    if (budget !== undefined) budget.used.bytes += chunk.length;
    if (total > maxBytes) {
      failure.error ??= upstreamError(
        "upstream_response_too_large",
        "The upstream answer exceeded the response size limit.",
        { maxResponseBytes: input.limits.maxResponseBytes },
      );
      return;
    }
    yield chunk;
  }
}

/** The whole body as text. */
async function readText(chunks: AsyncIterable<Uint8Array>): Promise<string> {
  const parts: Uint8Array[] = [];
  for await (const chunk of chunks) parts.push(chunk);
  return Buffer.concat(parts).toString("utf8");
}

/** The upstream error of what a request failed with: an abort, a broken stream. */
function failureOf(error: unknown, input: IExchangeJsonRpcArgs, timeout: AbortSignal): IUpstreamError {
  if (input.signal?.aborted === true)
    return upstreamError("upstream_cancelled", "The upstream request was cancelled.");
  if (timeout.aborted) {
    return upstreamError("upstream_timed_out", "The upstream server did not answer in time.", {
      timeoutMs: input.limits.timeoutMs,
    });
  }
  return upstreamError(
    "upstream_unreachable",
    "The upstream server could not be reached.",
    { origin: input.url.origin },
    error,
  );
}

/** Whether a value is a plain JSON object. */
function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
