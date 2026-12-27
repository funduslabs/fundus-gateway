import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `409` `server_prefix_taken`: another server of the tenant has the prefix.
 *
 * @returns The request error, pointing at `/data/attributes/prefix`.
 */
export function serverPrefixTaken(): IRequestError {
  return {
    code: "server_prefix_taken",
    detail: "Another server of this tenant has this prefix.",
    source: { pointer: "/data/attributes/prefix" },
  };
}
