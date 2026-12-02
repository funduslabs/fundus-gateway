import { FundusError } from "@funduslabs/core";

/**
 * `422` `server_url_refused`: the gateway may not call the URL (ADR 0002
 * §6.4): not `https` (or `http` without the operator's consent), user info
 * or a fragment (`upstream_url_refused`), or a host that is or resolves
 * only to a forbidden address (`upstream_address_forbidden`). The detail
 * names that code and never repeats the URL.
 */
export function serverUrlRefused(reason: string): FundusError {
  return new FundusError("server_url_refused", `The gateway may not call this URL (${reason}).`, {
    status: 422,
    details: { source: { pointer: "/data/attributes/url" } },
  });
}
