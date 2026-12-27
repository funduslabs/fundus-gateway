import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `422` `credential_unavailable`: the server's secret reference did not
 * resolve to a credential. The detail names only the
 * code of the failure (`secret_not_bound`, `secret_source_unavailable`,
 * `credential_invalid`, …), never the value;
 * `log.reason` holds that code for the caller.
 *
 * @param reason - The code of the failure, such as `secret_not_bound`.
 * @returns The `credential_unavailable` request error.
 */
export function credentialUnavailable(reason: string): IRequestError {
  return {
    code: "credential_unavailable",
    detail: `The server's credential could not be resolved (${reason}): check its credential configuration and the secret.`,
    log: { reason },
  };
}
