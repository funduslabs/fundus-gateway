import { FundusError } from "@funduslabs/core";

/**
 * `422` `secret_kind_mismatch`: a `dynamic_secret` server's reference names
 * no dynamic mount of the gateway's Vault, or a `secret_reference` server's
 * names one (ADR 0029 §2).
 */
export function secretKindMismatch(message: string): FundusError {
  return new FundusError("secret_kind_mismatch", message, {
    status: 422,
    details: { source: { pointer: "/data/attributes/reference" } },
  });
}
