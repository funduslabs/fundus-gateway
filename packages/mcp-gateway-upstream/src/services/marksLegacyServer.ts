import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IExchangeAnswer } from "../interfaces/IExchangeAnswer.ts";
import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";

/**
 * The errors a modern server refuses a request with: a header that does not
 * match the body, a missing client capability and an unsupported protocol
 * version.
 */
const MODERN_ERRORS: ReadonlySet<number> = new Set([-32020, -32021, -32022]);

/**
 * Whether a request sent as MCP 2026-07-28 found a legacy server: a `400`
 * without a recognized modern JSON-RPC error, as the backward compatibility
 * rules of Streamable HTTP say. A modern server answers `400` only with one
 * of those errors, so its refusals never cause a fallback.
 *
 * @param answered - The answer to the request, or the upstream error of why there is none.
 * @returns Whether the server answered as a legacy server does.
 */
export function marksLegacyServer(answered: IResult<IExchangeAnswer, IUpstreamError>): boolean {
  if (!answered.isOk) {
    return answered.error.code === "upstream_http_error" && answered.error.details?.["status"] === 400;
  }
  const { status, outcome } = answered.value;
  return status === 400 && (outcome.error === undefined || !MODERN_ERRORS.has(outcome.error.code));
}
