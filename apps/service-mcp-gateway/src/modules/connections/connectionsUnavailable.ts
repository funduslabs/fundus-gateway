import { FundusError } from "@funduslabs/core";

/**
 * `409` `connections_unavailable`: the gateway cannot connect accounts,
 * since it has no key management to encrypt people's tokens with
 * (`keyManagement`) or does not know the tenant origin for the callback.
 */
export function connectionsUnavailable(reason: "no_key_management" | "tenant_origin_unknown"): FundusError {
  return new FundusError(
    "connections_unavailable",
    reason === "no_key_management"
      ? "The MCP gateway cannot connect accounts: an administrator has to configure keyManagement."
      : "The MCP gateway cannot connect accounts: it does not know the tenant origin of this request.",
    { status: 409, details: { reason } },
  );
}
