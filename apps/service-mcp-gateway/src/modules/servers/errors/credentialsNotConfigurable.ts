import type { IRequestError } from "@fundusstack/server";

/**
 * `409` `credentials_not_configurable`: the server's credential mode has
 * nothing of this kind to configure: a secret reference only for
 * `secret_reference` and `dynamic_secret`, a stored secret only for
 * `stored_secret`, an OAuth configuration only for `oauth_per_person`.
 *
 * @param mode - The server's credential mode, named in the detail.
 * @param what - The kind of configuration the request tried to change.
 * @returns The request error with a detail that names the mode and what it lacks.
 */
export function credentialsNotConfigurable(
  mode: string,
  what: "reference" | "secret" | "oauth",
): IRequestError {
  const messages = {
    reference: `A server with the credential mode ${mode} has no secret reference to configure.`,
    secret: `A server with the credential mode ${mode} has no stored secret; only stored_secret has.`,
    oauth: `A server with the credential mode ${mode} has no OAuth configuration; only oauth_per_person has.`,
  };
  return { code: "credentials_not_configurable", detail: messages[what] };
}
