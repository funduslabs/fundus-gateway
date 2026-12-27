import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IBodyReading } from "../interfaces/IBodyReading.ts";
import type { IExchangeJsonRpcArgs } from "../interfaces/IExchangeJsonRpcArgs.ts";
import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";
import type { IUpstreamOutcome } from "../interfaces/IUpstreamOutcome.ts";
import { resourceMetadata } from "../constants/resourceMetadata.ts";
import { discard } from "./discard.ts";
import { fromStream } from "./fromStream.ts";
import { limitedBody } from "./limitedBody.ts";
import { outcomeOf } from "./outcomeOf.ts";
import { readText } from "./readText.ts";
import { upstreamError } from "./upstreamError.ts";

/** A `resource_metadata` parameter of a `WWW-Authenticate` challenge. */
const RESOURCE_METADATA = /resource_metadata="([^"]*)"/u;

/**
 * Whether the `resource_metadata` URL of a challenge may be kept: HTTP(S) without user info.
 *
 * @param url - The parsed URL, or `null` for one that did not parse.
 * @returns Whether the URL may be kept beside the error.
 */
function isKeptMetadataUrl(url: URL | null): url is URL {
  return (
    url !== null &&
    (url.protocol === "https:" || url.protocol === "http:") &&
    url.username === "" &&
    url.password === ""
  );
}

/**
 * The error of a `401`, with the `resource_metadata` URL of its challenge kept beside it.
 *
 * @param response - The `401` answer, whose body is dropped.
 * @returns `upstream_unauthorized`.
 */
function unauthorizedErrorOf(response: Response): IUpstreamError {
  discard(response);
  const challenge = response.headers.get("www-authenticate") ?? "";
  const metadataUrl = URL.parse(RESOURCE_METADATA.exec(challenge)?.[1] ?? "");
  const error = upstreamError({
    code: "upstream_unauthorized",
    detail: "The upstream server asks for a credential.",
  });
  // Upstream-controlled, so kept beside the error and never in its details (`resourceMetadataOf`).
  if (isKeptMetadataUrl(metadataUrl)) resourceMetadata.set(error, metadataUrl.href);
  return error;
}

/**
 * The answer in a JSON body, if it answers the request.
 *
 * @param input - The request.
 * @param response - The answer with a JSON body.
 * @param reading - The request's signal, the body failure and how a rejection maps.
 * @returns The outcome or the body's failure, or `undefined` for a body that does not answer the request.
 */
async function readJsonAnswer(
  input: IExchangeJsonRpcArgs,
  response: Response,
  reading: IBodyReading,
): Promise<IResult<IUpstreamOutcome, IUpstreamError> | undefined> {
  const succeeded = response.status >= 200 && response.status <= 299;
  const text = await readText(limitedBody(input, response, reading.record));
  if (reading.failure.error !== undefined) return err(reading.failure.error);
  // An error with id `null` (the server could not read the id) can only answer this request on an HTTP error.
  const outcome = outcomeOf(text, input.message.id, !succeeded);
  if (outcome !== undefined && (succeeded || outcome.error !== undefined)) return ok(outcome);
  return undefined;
}

/**
 * The error of an answer that holds no JSON-RPC response to the request.
 *
 * @param status - The HTTP status of the answer.
 * @returns `upstream_protocol_error` for a success, else `upstream_http_error`.
 */
function statusErrorOf(status: number): IUpstreamError {
  if (status >= 200 && status <= 299) {
    return upstreamError({
      code: "upstream_protocol_error",
      detail: "The upstream server did not answer with a JSON-RPC response.",
      details: { status },
    });
  }
  return upstreamError({
    code: "upstream_http_error",
    detail: `The upstream server answered with HTTP ${status}.`,
    details: { status },
  });
}

/**
 * The outcome of a final response, or the error it stands for.
 *
 * @param input - The request.
 * @param response - The final answer, after the redirects.
 * @param reading - The request's signal, the body failure and how a rejection maps.
 * @returns The `result` or JSON-RPC `error` answering the request, or the upstream error of why there is none.
 */
export async function answerOf(
  input: IExchangeJsonRpcArgs,
  response: Response,
  reading: IBodyReading,
): Promise<IResult<IUpstreamOutcome, IUpstreamError>> {
  const { status } = response;
  const type = (response.headers.get("content-type") ?? "").split(";")[0]?.trim().toLowerCase();
  const succeeded = status >= 200 && status <= 299;
  if (status === 401) return err(unauthorizedErrorOf(response));
  if (succeeded && type === "text/event-stream") return await fromStream(input, response, reading);
  if (type === "application/json") {
    const answered = await readJsonAnswer(input, response, reading);
    if (answered !== undefined) return answered;
  } else {
    discard(response);
  }
  return err(statusErrorOf(status));
}
