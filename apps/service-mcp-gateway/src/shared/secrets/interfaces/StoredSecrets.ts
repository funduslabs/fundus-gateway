import type { KeyRing } from "@fundusstack/secrets";
import type { StoredSecretInput } from "./StoredSecretInput.ts";

/**
 * Secrets the gateway stores itself, envelope encrypted: each with the data
 * key of its tenant, the data keys with the master key of `keyManagement`.
 * Made by `createStoredSecrets`; errors are `FundusError`s of
 * `@funduslabs/core`.
 */
export interface StoredSecrets {
  /** Encrypts a secret of a tenant, bound to `associatedData`; returns the ciphertext to store. */
  encrypt(input: StoredSecretInput & { readonly plaintext: string }): Promise<string>;
  /**
   * Decrypts a stored ciphertext with the same `associatedData`:
   * `secret_decryption_failed` for another tenant, row or changed text,
   * `encryption_key_unknown` once the tenant's data key is gone.
   */
  decrypt(input: StoredSecretInput & { readonly ciphertext: string }): Promise<string>;
  /** The data keys of a tenant as a key ring, for the OAuth client of its connections; get it before a transaction. */
  keyRingOf(tenantId: string): Promise<KeyRing>;
  /** After a master key rotation: wraps the data key of every tenant again; returns how many. */
  rewrap(): Promise<number>;
}
