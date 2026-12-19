import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";

/** The status of each code: `502` for answers, `504` for silence, `499` for a cancelled request. */
const STATUS: Record<IUpstreamError["code"], number> = {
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

/**
 * An error of the upstream client, with the HTTP status of its code. `details` never hold credentials,
 * arguments or results.
 *
 * @param code - One of `UPSTREAM_ERROR_CODES`, or `internal` for a request the client cannot build.
 * @param detail - What happened, for people; never what the upstream server sent.
 * @param details - Facts the MCP endpoint reports, such as `maxResponseBytes` or the HTTP `status`.
 * @param cause - What caused the failure; never sent to a client.
 * @returns The error as a value.
 */
export function upstreamError(
  code: IUpstreamError["code"],
  detail: string,
  details?: Record<string, unknown>,
  cause?: unknown,
): IUpstreamError {
  return {
    code,
    detail,
    status: STATUS[code],
    ...(details === undefined ? {} : { details }),
    ...(cause === undefined ? {} : { cause }),
  };
}
