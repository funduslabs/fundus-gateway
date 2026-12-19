import type { UpstreamError } from "../interfaces/UpstreamError.ts";

/** The status of each code: `502` for answers, `504` for silence, `499` for a cancelled request. */
const STATUS: Record<UpstreamError["code"], number> = {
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
  internal: 500,
};

/** An error of the upstream client. `details` never hold credentials, arguments or results. */
export function upstreamError(
  code: UpstreamError["code"],
  detail: string,
  details?: Record<string, unknown>,
  cause?: unknown,
): UpstreamError {
  return {
    code,
    detail,
    status: STATUS[code],
    ...(details === undefined ? {} : { details }),
    ...(cause === undefined ? {} : { cause }),
  };
}
