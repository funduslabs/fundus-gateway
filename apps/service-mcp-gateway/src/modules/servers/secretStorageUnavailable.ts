import { FundusError } from "@funduslabs/core";

/**
 * `409` `secret_storage_unavailable`: the gateway cannot store or read a
 * secret, since it has no master key (`keyManagement`).
 */
export function secretStorageUnavailable(): FundusError {
  return new FundusError(
    "secret_storage_unavailable",
    "The MCP gateway cannot store secrets: an administrator has to configure keyManagement.",
    { status: 409 },
  );
}
