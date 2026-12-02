import { FundusError } from "@funduslabs/core";

/**
 * `422` `secret_provider_missing`: no configured provider resolves the
 * reference's scheme, or a `dynamic_secret` is not in Vault (ADR 0019 §2).
 */
export function secretProviderMissing(message: string): FundusError {
  return new FundusError("secret_provider_missing", message, {
    status: 422,
    details: { source: { pointer: "/data/attributes/reference" } },
  });
}
