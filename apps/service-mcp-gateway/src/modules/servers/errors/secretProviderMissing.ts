import type { IRequestError } from "@fundusstack/server";

/**
 * `422` `secret_provider_missing`: no configured provider resolves the
 * reference's scheme, or a `dynamic_secret` is not in Vault.
 *
 * @param message - The detail that says which provider is missing.
 * @returns The request error, pointing at `/data/attributes/reference`.
 */
export function secretProviderMissing(message: string): IRequestError {
  return {
    code: "secret_provider_missing",
    detail: message,
    source: { pointer: "/data/attributes/reference" },
  };
}
