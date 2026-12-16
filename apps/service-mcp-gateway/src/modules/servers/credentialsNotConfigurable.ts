import { FundusError } from "@fundusstack/core";

/**
 * `409` `credentials_not_configurable`: the server's credential mode has
 * nothing of this kind to configure: a secret reference only for
 * `secret_reference` and `dynamic_secret`, a stored secret only for
 * `stored_secret`, an OAuth configuration only for `oauth_per_person`.
 */
export function credentialsNotConfigurable(
  mode: string,
  what: "reference" | "secret" | "oauth",
): FundusError {
  const messages = {
    reference: `A server with the credential mode ${mode} has no secret reference to configure.`,
    secret: `A server with the credential mode ${mode} has no stored secret; only stored_secret has.`,
    oauth: `A server with the credential mode ${mode} has no OAuth configuration; only oauth_per_person has.`,
  };
  return new FundusError("credentials_not_configurable", messages[what], { status: 409 });
}
