import type { IRequestError } from "@fundusstack/server";

/**
 * `422` `secret_kind_mismatch`: a `dynamic_secret` server's reference names
 * no dynamic mount of the gateway's Vault, or a `secret_reference` server's
 * names one.
 *
 * @param message - The detail that says which kind of reference the server needs.
 * @returns The `secret_kind_mismatch` request error, pointing at the reference attribute.
 */
export function secretKindMismatch(message: string): IRequestError {
  return {
    code: "secret_kind_mismatch",
    detail: message,
    source: { pointer: "/data/attributes/reference" },
  };
}
