import { type Agent, request as httpRequest, type IncomingMessage } from "node:http";
import { request as httpsRequest } from "node:https";
import { pipeline } from "node:stream";
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib";
import { isFundusError } from "@fundusstack/core";
import type { ExchangeInput } from "./interfaces/ExchangeInput.ts";
import type { UpstreamOutcome } from "./interfaces/UpstreamOutcome.ts";
import { readSseData } from "./readSseData.ts";
import { resourceMetadata } from "./resourceMetadata.ts";
import { jsonRpcResponseSchema } from "./schemas/jsonRpcResponseSchema.ts";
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
 * most 3 times, each hop with the guard current at that moment. The
 * timeout covers the whole request, the wait for the guard included; the
 * answer must stay below the size limit, counted on the bytes received and
 * on the decoded bytes. Cancelling closes the connection, and a cancelled
 * request never returns an answer. Fails with an upstream error code.
 */
export async function exchangeJsonRpc(input: ExchangeInput): Promise<UpstreamOutcome> {
  const timeout = AbortSignal.timeout(input.limits.timeoutMs);
  const signal = input.signal === undefined ? timeout : AbortSignal.any([timeout, input.signal]);
  const body = JSON.stringify({ jsonrpc: "2.0", ...input.message });
  try {
    const response = await follow(input, body, signal);
    // The request's signal does not reach a response that has started; close it on abort as well.
    const close = (): void => {
      response.destroy(signal.reason as Error);
    };
    signal.addEventListener("abort", close, { once: true });
    try {
      const outcome = await answerOf(input, response, signal);
      signal.throwIfAborted();
      return outcome;
    } catch (error) {
      response.destroy();
      throw error;
    } finally {
      signal.removeEventListener("abort", close);
    }
  } catch (error) {
    throw failureOf(error, input, timeout);
  }
}

/** Sends the request, following the redirects the gateway allows; returns the final response. */
async function follow(input: ExchangeInput, body: string, signal: AbortSignal): Promise<IncomingMessage> {
  let url = input.url;
  for (let hop = 0; ; hop += 1) {
    const connection = await input.connectionOf(url.protocol, signal);
    const allowed = connection.guard.checkHostAllowed(url.hostname);
    if (!allowed.isOk) {
      throw upstreamError(
        "upstream_address_forbidden",
        "The upstream server's address must not be reached.",
        undefined,
        allowed.error,
      );
    }
    const response = await send(url, connection.agent, input.headers, body, signal);
    const status = response.statusCode ?? 0;
    if (status < 300 || status > 399) return response;
    // Not read: a redirect's body counts for no limit, so it is not received at all.
    response.destroy();
    const location = response.headers.location;
    const target = location === undefined ? null : URL.parse(location, url);
    if (
      (status !== 307 && status !== 308) ||
      target === null ||
      target.protocol !== input.url.protocol ||
      target.origin !== input.url.origin ||
      target.username !== "" ||
      target.password !== "" ||
      hop >= MAX_REDIRECTS
    ) {
      throw upstreamError(
        "upstream_redirect_refused",
        "The upstream server redirected to a target the gateway does not follow.",
        { status },
      );
    }
    target.hash = "";
    url = target;
  }
}

/** One HTTP request through a checked agent. */
function send(
  url: URL,
  agent: Agent,
  headers: Readonly<Record<string, string>>,
  body: string,
  signal: AbortSignal,
): Promise<IncomingMessage> {
  const request = url.protocol === "https:" ? httpsRequest : httpRequest;
  return new Promise((resolve, reject) => {
    const outgoing = request(
      url,
      {
        method: "POST",
        agent,
        headers: { ...headers, "content-length": String(Buffer.byteLength(body)) },
        signal,
      },
      resolve,
    );
    outgoing.on("error", reject);
    outgoing.end(body);
  });
}

/** The outcome of a final response, or the error it stands for. */
async function answerOf(
  input: ExchangeInput,
  response: IncomingMessage,
  signal: AbortSignal,
): Promise<UpstreamOutcome> {
  const status = response.statusCode ?? 0;
  const type = (response.headers["content-type"] ?? "").split(";")[0]?.trim().toLowerCase();
  const succeeded = status >= 200 && status <= 299;
  if (status === 401) {
    response.destroy();
    const challenge = response.headers["www-authenticate"] ?? "";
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
    throw error;
  }
  if (succeeded && type === "text/event-stream") return await fromStream(input, response, signal);
  if (type === "application/json") {
    // An error with id `null` (the server could not read the id) can only answer this request on an HTTP error.
    const outcome = outcomeOf(await readText(decodedBody(input, response)), input.message.id, !succeeded);
    if (outcome !== undefined && (succeeded || outcome.error !== undefined)) return outcome;
  } else {
    response.destroy();
  }
  if (succeeded) {
    throw upstreamError(
      "upstream_protocol_error",
      "The upstream server did not answer with a JSON-RPC response.",
      {
        status,
      },
    );
  }
  throw upstreamError("upstream_http_error", `The upstream server answered with HTTP ${status}.`, { status });
}

/** The answer on an event stream; progress for the request is relayed, everything else dropped. */
async function fromStream(
  input: ExchangeInput,
  response: IncomingMessage,
  signal: AbortSignal,
): Promise<UpstreamOutcome> {
  try {
    for await (const data of readSseData(decodedBody(input, response))) {
      signal.throwIfAborted();
      let message: unknown;
      try {
        message = JSON.parse(data);
      } catch {
        throw upstreamError("upstream_protocol_error", "The upstream server sent an event that is not JSON.");
      }
      if (!isObject(message) || message["jsonrpc"] !== "2.0") continue;
      if ("method" in message) {
        // A notification has no id; a request from the server is not part of this transport version and is dropped.
        if (message["method"] === "notifications/progress" && !("id" in message)) {
          relayProgress(input, message["params"]);
        }
        continue;
      }
      if (!("result" in message) && !("error" in message)) continue;
      const outcome = outcomeOf(data, input.message.id, false);
      if (outcome === undefined) {
        throw upstreamError(
          "upstream_protocol_error",
          "The upstream server answered another request on the stream.",
        );
      }
      return outcome;
    }
  } finally {
    response.destroy();
  }
  throw upstreamError("upstream_unreachable", "The upstream stream ended before its answer.");
}

/** Hands a progress notification to `onProgress` when it is well-formed and for this request's token. */
function relayProgress(input: ExchangeInput, params: unknown): void {
  if (input.progressToken === undefined || !isObject(params)) return;
  if (params["progressToken"] !== input.progressToken || typeof params["progress"] !== "number") return;
  input.onProgress?.(params);
}

/**
 * The outcome in a JSON-RPC response to `id`, else `undefined`: exactly
 * one of `result` and `error`; an error with id `null` only with `allowNullId`.
 */
function outcomeOf(text: string, id: string, allowNullId: boolean): UpstreamOutcome | undefined {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (!isObject(parsed) || "method" in parsed || "result" in parsed === "error" in parsed) return undefined;
  const response = jsonRpcResponseSchema.safeParse(parsed);
  if (!response.success) return undefined;
  if ("result" in response.data)
    return response.data.id === id ? { result: response.data.result } : undefined;
  return response.data.id === id || (allowNullId && response.data.id === null)
    ? { error: response.data.error }
    : undefined;
}

/** The decoded body, failing once the received or the decoded bytes exceed the limit or the budget. */
async function* decodedBody(input: ExchangeInput, response: IncomingMessage): AsyncGenerator<Buffer> {
  const encoding = String(response.headers["content-encoding"] ?? "identity")
    .trim()
    .toLowerCase();
  const decoder =
    encoding === "gzip" || encoding === "x-gzip"
      ? createGunzip()
      : encoding === "deflate"
        ? createInflate()
        : encoding === "br"
          ? createBrotliDecompress()
          : undefined;
  if (decoder === undefined && encoding !== "identity" && encoding !== "") {
    throw upstreamError("upstream_protocol_error", "The upstream server used an unknown content encoding.");
  }
  const limit = input.limits.maxResponseBytes;
  const { budget } = input;
  // Without a decoder the received bytes are the decoded ones, so both budgets apply to them.
  const receivedLimit = Math.min(
    limit,
    budget?.remaining.received ?? limit,
    decoder === undefined ? (budget?.remaining.decoded ?? limit) : limit,
  );
  const received = countBytes(input, receivedLimit, (bytes) => {
    if (budget !== undefined) budget.used.received += bytes;
  })(response);
  if (decoder === undefined) {
    for await (const chunk of received) {
      if (budget !== undefined) budget.used.decoded += chunk.length;
      yield chunk;
    }
    return;
  }
  yield* countBytes(input, Math.min(limit, budget?.remaining.decoded ?? limit), (bytes) => {
    if (budget !== undefined) budget.used.decoded += bytes;
  })(pipeline(received, decoder, () => {}));
}

/** A stream stage that fails after `maxBytes`, reporting every chunk's size to `counted`. */
function countBytes(
  input: ExchangeInput,
  maxBytes: number,
  counted: (bytes: number) => void,
): (source: AsyncIterable<Buffer>) => AsyncGenerator<Buffer> {
  return async function* count(source) {
    let total = 0;
    for await (const chunk of source) {
      total += chunk.length;
      counted(chunk.length);
      if (total > maxBytes) {
        throw upstreamError(
          "upstream_response_too_large",
          "The upstream answer exceeded the response size limit.",
          {
            maxResponseBytes: input.limits.maxResponseBytes,
          },
        );
      }
      yield chunk;
    }
  };
}

/** The whole body as text. */
async function readText(chunks: AsyncIterable<Buffer>): Promise<string> {
  const parts: Buffer[] = [];
  for await (const chunk of chunks) parts.push(chunk);
  return Buffer.concat(parts).toString("utf8");
}

/** The upstream error a failure stands for. */
function failureOf(error: unknown, input: ExchangeInput, timeout: AbortSignal): unknown {
  if (isFundusError(error) && error.code.startsWith("upstream_")) return error;
  if (input.signal?.aborted === true)
    return upstreamError("upstream_cancelled", "The upstream request was cancelled.");
  if (timeout.aborted) {
    return upstreamError("upstream_timed_out", "The upstream server did not answer in time.", {
      timeoutMs: input.limits.timeoutMs,
    });
  }
  // Compared by code: the guard's errors may come from another copy of `@fundusstack/core`.
  const code = (error as { code?: unknown } | null)?.code;
  if (code === "outbound_address_forbidden") {
    return upstreamError(
      "upstream_address_forbidden",
      "The upstream server's address must not be reached.",
      undefined,
      error,
    );
  }
  if (code === "outbound_guard_unavailable") {
    return upstreamError(
      "upstream_guard_unavailable",
      "The addresses of the gateway's own infrastructure are not known yet.",
      undefined,
      error,
    );
  }
  if (error instanceof TypeError) return error;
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
