import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";
import type { IUpstreamErrorArgs } from "../interfaces/IUpstreamErrorArgs.ts";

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
 * @param args - The code, what happened for people, the facts the MCP endpoint reports and the cause.
 * @returns The error as a value.
 */
export function upstreamError(args: IUpstreamErrorArgs): IUpstreamError {
  const { code, detail, details, cause } = args;
  return {
    code,
    detail,
    status: STATUS[code],
    ...(details === undefined ? {} : { details }),
    ...(cause === undefined ? {} : { cause }),
  };
}
