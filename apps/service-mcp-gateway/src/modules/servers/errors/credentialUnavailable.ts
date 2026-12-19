import type { RequestError } from "@fundusstack/server";

/**
 * `422` `credential_unavailable`: the server's secret reference did not
 * resolve to a credential, or its stored secret did not decrypt. The detail names only the
 * provider's code (`secret_not_found`, `secret_provider_missing`,
 * `secret_decryption_failed`, `credential_invalid`, …), never the value or what the provider said;
 * `log.reason` holds that code for the caller.
 */
export function credentialUnavailable(reason: string): RequestError {
  return {
    code: "credential_unavailable",
    detail: `The server's credential could not be resolved (${reason}): check its credential configuration and the gateway's secret providers.`,
    log: { reason },
  };
}
