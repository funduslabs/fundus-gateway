import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `422` `server_url_refused`: the gateway may not call the URL: not `https` (or `http` without the operator's consent), user info
 * or a fragment (`upstream_url_refused`), or a host that is or resolves
 * only to a forbidden address (`upstream_address_forbidden`). The detail
 * names that code and never repeats the URL.
 *
 * @param reason - The refusal's code, `upstream_url_refused` or `upstream_address_forbidden`.
 * @returns The `server_url_refused` request error, pointing at the URL attribute.
 */
export function serverUrlRefused(reason: string): IRequestError {
  return {
    code: "server_url_refused",
    detail: `The gateway may not call this URL (${reason}).`,
    source: { pointer: "/data/attributes/url" },
  };
}
