import type { IResult } from "@fundusstack/core";
import type { IRequestError } from "@fundusstack/server";
import type { IDataKeys, IKeyRing } from "@fundusstack/secrets";
import type { IStoredSecretArgs } from "./IStoredSecretArgs.ts";

/**
 * Secrets the gateway stores itself, envelope encrypted: each with the data
 * key of its tenant, the data keys with the master key of `keyManagement`.
 * Made by `createStoredSecrets`; every method returns its failure.
 */
export interface IStoredSecrets {
  /** Encrypts a secret of a tenant, bound to `associatedData`; returns the ciphertext to store. */
  encrypt(input: IStoredSecretArgs & { readonly plaintext: string }): Promise<IResult<string, IRequestError>>;
  /**
   * Decrypts a stored ciphertext with the same `associatedData`:
   * `secret_decryption_failed` for another tenant, row or changed text,
   * `encryption_key_unknown` once the tenant's data key is gone.
   */
  decrypt(
    input: IStoredSecretArgs & { readonly ciphertext: string },
  ): Promise<IResult<string, IRequestError>>;
  /** The data keys of a tenant as a key ring, for the OAuth client of its connections; get it before a transaction. */
  keyRingOf(tenantId: string): Promise<IResult<IKeyRing, IRequestError>>;
  /** After a master key rotation: wraps the data key of every tenant again; returns how many. */
  rewrap(): Promise<IResult<number, IRequestError>>;
  /** The data keys of the tenants, which also encrypt their pseudonym keys. */
  readonly dataKeys: IDataKeys;
}
