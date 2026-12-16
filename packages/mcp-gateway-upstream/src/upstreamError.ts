import { FundusError } from "@fundusstack/core";
import type { UpstreamErrorCode } from "./interfaces/UpstreamErrorCode.ts";

/** The status of each code: `502` for answers, `504` for silence, `499` for a cancelled request. */
const STATUS: Record<UpstreamErrorCode, number> = {
  upstream_url_refused: 400,
  upstream_address_forbidden: 400,
  upstream_unreachable: 502,
  upstream_timed_out: 504,
  upstream_cancelled: 499,
  upstream_response_too_large: 502,
  upstream_unauthorized: 502,
  upstream_redirect_refused: 502,
  upstream_http_error: 502,
  upstream_protocol_error: 502,
  upstream_rpc_error: 502,
  upstream_guard_unavailable: 503,
};

/** A `FundusError` of the upstream client. `details` never hold credentials, arguments or results. */
export function upstreamError(
  code: UpstreamErrorCode,
  message: string,
  details?: Record<string, unknown>,
  cause?: unknown,
): FundusError {
  return new FundusError(code, message, {
    status: STATUS[code],
    ...(details === undefined ? {} : { details }),
    ...(cause === undefined ? {} : { cause }),
  });
}
