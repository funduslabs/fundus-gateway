import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `409` `connections_unavailable`: the gateway cannot connect accounts,
 * since it does not know the tenant origin for the callback.
 *
 * @param reason - Why connecting is unavailable, logged but not shown to the caller.
 * @returns The error.
 */
export function connectionsUnavailable(reason: "tenant_origin_unknown"): IRequestError {
  return {
    code: "connections_unavailable",
    detail: "The MCP gateway cannot connect accounts: it does not know the tenant origin of this request.",
    log: { reason },
  };
}
