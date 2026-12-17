import type { RequestError } from "@fundusstack/server";

/**
 * `422` `secret_kind_mismatch`: a `dynamic_secret` server's reference names
 * no dynamic mount of the gateway's Vault, or a `secret_reference` server's
 * names one.
 */
export function secretKindMismatch(message: string): RequestError {
  return {
    code: "secret_kind_mismatch",
    detail: message,
    source: { pointer: "/data/attributes/reference" },
  };
}
