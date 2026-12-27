import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `409` `credentials_not_configurable`: the server's credential mode has
 * nothing of this kind to configure: a secret reference only for
 * `secret_reference`, an OAuth configuration only for `oauth_per_person`.
 *
 * @param mode - The server's credential mode, named in the detail.
 * @param what - The kind of configuration the request tried to change.
 * @returns The request error with a detail that names the mode and what it lacks.
 */
export function credentialsNotConfigurable(mode: string, what: "reference" | "oauth"): IRequestError {
  const messages = {
    reference: `A server with the credential mode ${mode} has no secret reference to configure.`,
    oauth: `A server with the credential mode ${mode} has no OAuth configuration; only oauth_per_person has.`,
  };
  return { code: "credentials_not_configurable", detail: messages[what] };
}
