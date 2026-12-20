import type { IRequestError } from "@fundusstack/server";

/**
 * `422` `credential_unavailable`: the server's secret reference did not
 * resolve to a credential, or its stored secret did not decrypt. The detail names only the
 * provider's code (`secret_not_found`, `secret_provider_missing`,
 * `secret_decryption_failed`, `credential_invalid`, …), never the value or what the provider said;
 * `log.reason` holds that code for the caller.
 *
 * @param reason - The provider's error code, such as `secret_not_found`.
 * @returns The `credential_unavailable` request error.
 */
export function credentialUnavailable(reason: string): IRequestError {
  return {
    code: "credential_unavailable",
    detail: `The server's credential could not be resolved (${reason}): check its credential configuration and the gateway's secret providers.`,
    log: { reason },
  };
}
