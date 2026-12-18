import { err, type IError, ok } from "@fundusstack/core";
import { type UpstreamError, type UpstreamSend, upstreamError } from "@fundusstack/mcp-gateway-upstream";
import type { WayOut } from "../clients/wayOut/interfaces/WayOut.ts";

/**
 * How the upstream client sends: every request through the way out, for
 * the tenant of the server, with the way out's refusals as upstream errors.
 * A refused address is `upstream_address_forbidden`, a target the way out
 * cannot reach or that answers too late `upstream_unreachable` or
 * `upstream_timed_out`. A way out that cannot be reached, or that refuses
 * the gateway itself (its JWT, its request), is `upstream_guard_unavailable`:
 * the installation's fault, not the server's.
 *
 * @param wayOut - The way out.
 * @returns The send of the upstream client.
 */
export function upstreamSendOf(wayOut: Pick<WayOut, "fetchFor">): UpstreamSend {
  return async ({ url, tenantId, ...init }) => {
    const answer = await wayOut.fetchFor(tenantId)(url, init);
    return answer.isOk ? ok(answer.value) : err(upstreamErrorOf(answer.error, url));
  };
}

/** The upstream error of a call the way out did not answer for the target. */
function upstreamErrorOf(error: IError, url: URL): UpstreamError {
  switch (error.code) {
    case "outbound_address_forbidden":
      return upstreamError(
        "upstream_address_forbidden",
        "The upstream server's address must not be reached.",
        undefined,
        error,
      );
    case "gateway_timeout":
      return upstreamError(
        "upstream_timed_out",
        "The upstream server did not answer in time.",
        undefined,
        error,
      );
    case "client_closed_request":
      return upstreamError("upstream_cancelled", "The upstream request was cancelled.", undefined, error);
    // The way out's own refusals carry no cause; a call that never reached it carries what failed.
    case "bad_gateway":
      if (error.cause === undefined) {
        return upstreamError(
          "upstream_unreachable",
          "The upstream server could not be reached.",
          { origin: url.origin },
          error,
        );
      }
      break;
    default:
      break;
  }
  return upstreamError(
    "upstream_guard_unavailable",
    "The way out of the installation cannot be reached or refused the call.",
    undefined,
    error,
  );
}
