import type { RequestError } from "@fundusstack/server";

/**
 * `422` `secret_provider_missing`: no configured provider resolves the
 * reference's scheme, or a `dynamic_secret` is not in Vault.
 */
export function secretProviderMissing(message: string): RequestError {
  return {
    code: "secret_provider_missing",
    detail: message,
    source: { pointer: "/data/attributes/reference" },
  };
}
