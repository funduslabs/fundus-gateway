import { FundusError } from "@fundusstack/core";

/**
 * `422` `credential_unavailable`: the server's secret reference did not
 * resolve to a credential, or its stored secret did not decrypt. The detail names only the
 * provider's code (`secret_not_found`, `secret_provider_missing`,
 * `secret_decryption_failed`, `credential_invalid`, …), never the value or what the provider said.
 */
export function credentialUnavailable(reason: string): FundusError {
  return new FundusError(
    "credential_unavailable",
    `The server's credential could not be resolved (${reason}): check its credential configuration and the gateway's secret providers.`,
    { status: 422, details: { reason } },
  );
}
