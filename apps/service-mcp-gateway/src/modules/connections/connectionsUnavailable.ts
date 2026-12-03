import { FundusError } from "@funduslabs/core";

/**
 * `409` `connections_unavailable`: the gateway cannot connect accounts,
 * since it has no key ring for people's tokens (`connections.encryptionKeys`)
 * or does not know the tenant origin for the callback (ADR 0025 §12).
 */
export function connectionsUnavailable(reason: "no_key_ring" | "tenant_origin_unknown"): FundusError {
  return new FundusError(
    "connections_unavailable",
    reason === "no_key_ring"
      ? "The MCP gateway cannot connect accounts: an administrator has to configure connections.encryptionKeys."
      : "The MCP gateway cannot connect accounts: it does not know the tenant origin of this request.",
    { status: 409, details: { reason } },
  );
}
