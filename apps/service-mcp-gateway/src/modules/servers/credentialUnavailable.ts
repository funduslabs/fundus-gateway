import { FundusError } from "@funduslabs/core";

/**
 * `422` `credential_unavailable`: the server's secret reference did not
 * resolve to a credential (ADR 0019 §4). The detail names only the
 * provider's code (`secret_not_found`, `secret_provider_missing`,
 * `credential_invalid`, …), never the value or what the provider said.
 */
export function credentialUnavailable(reason: string): FundusError {
  return new FundusError(
    "credential_unavailable",
    `The server's credential could not be resolved (${reason}): check its secret reference and the gateway's secret providers.`,
    { status: 422, details: { reason } },
  );
}
