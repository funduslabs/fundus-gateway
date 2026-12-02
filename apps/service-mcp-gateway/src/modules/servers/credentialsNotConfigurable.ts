import { FundusError } from "@funduslabs/core";

/**
 * `409` `credentials_not_configurable`: the server's credential mode has no
 * secret reference to configure (`none`, `oauth_per_person`, ADR 0019 §2).
 */
export function credentialsNotConfigurable(mode: string): FundusError {
  return new FundusError(
    "credentials_not_configurable",
    `A server with the credential mode ${mode} has no secret reference to configure.`,
    { status: 409 },
  );
}
