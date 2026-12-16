import { FundusError } from "@fundusstack/core";

/**
 * `409` `connections_unavailable`: the gateway cannot connect accounts,
 * since it does not know the tenant origin for the callback.
 */
export function connectionsUnavailable(reason: "tenant_origin_unknown"): FundusError {
  return new FundusError(
    "connections_unavailable",
    "The MCP gateway cannot connect accounts: it does not know the tenant origin of this request.",
    { status: 409, details: { reason } },
  );
}
