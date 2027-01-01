import { err, type IError, ok } from "@fundusstack/platform-sdk/core";
import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";
import type { IUpstreamSend } from "../interfaces/IUpstreamSend.ts";
import { upstreamError } from "../errors/upstreamError.ts";
import type { IWayOut } from "../interfaces/IWayOut.ts";

/** What the way out's codes that always mean the same become, by code. */
const KNOWN_REFUSALS: ReadonlyMap<string, Pick<IUpstreamError, "code" | "detail">> = new Map([
  [
    "outbound_address_forbidden",
    { code: "upstream_address_forbidden", detail: "The upstream server's address must not be reached." },
  ],
  [
    "outbound_address_blocked",
    { code: "upstream_address_forbidden", detail: "Calls to the upstream server's address are blocked." },
  ],
  ["gateway_timeout", { code: "upstream_timed_out", detail: "The upstream server did not answer in time." }],
  ["client_closed_request", { code: "upstream_cancelled", detail: "The upstream request was cancelled." }],
]);

/**
 * How the upstream client sends: every request through the way out, for
 * the tenant of the server, with the way out's refusals as upstream errors.
 * A refused address, also one blocked because a connector left it, is
 * `upstream_address_forbidden`, a target the way out cannot reach or that
 * answers too late `upstream_unreachable` or `upstream_timed_out`. A way out that cannot be reached, or that refuses
 * the gateway itself (its JWT, its request), is `upstream_guard_unavailable`:
 * the installation's fault, not the server's.
 *
 * @param wayOut - The way out.
 * @returns The send of the upstream client.
 */
export function upstreamSendOf(wayOut: Pick<IWayOut, "fetchFor">): IUpstreamSend {
  return async ({ url, tenantId, ...init }) => {
    const answer = await wayOut.fetchFor(tenantId)(url, init);
    return answer.isOk ? ok(answer.value) : err(upstreamErrorOf(answer.error, url));
  };
}

/** The upstream error of a call the way out did not answer for the target. */
function upstreamErrorOf(error: IError, url: URL): IUpstreamError {
  const known = KNOWN_REFUSALS.get(error.code);
  if (known !== undefined) return upstreamError({ ...known, cause: error });
  // The way out's own refusals carry no cause; a call that never reached it carries what failed.
  if (error.code === "bad_gateway" && error.cause === undefined) {
    return upstreamError({
      code: "upstream_unreachable",
      detail: "The upstream server could not be reached.",
      details: { origin: url.origin },
      cause: error,
    });
  }
  return upstreamError({
    code: "upstream_guard_unavailable",
    detail: "The way out of the installation cannot be reached or refused the call.",
    cause: error,
  });
}
