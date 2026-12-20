import type { IResolvedSecret, ISecretReference, ISecretResolveContext } from "@fundusstack/secrets";
import type { AzureKeyVaultSecretReference } from "@fundusstack/secrets-azure-key-vault";

/**
 * The provider of each scheme the gateway serves: Vault or a `static`
 * entry for `vault://`, Azure Key Vault or a `static` entry for `azkv://`.
 * Each rejects with an `Error` that has a code of the registry when it
 * cannot resolve a reference. It stands in for the providers of
 * `@fundusstack/secrets` before 0.11 and is temporary: FUN-220 replaces it
 * with the secret provider contract.
 */
export interface IGatewaySecretProviders {
  /** Resolves a `vault://` reference. */
  readonly vault?: (reference: ISecretReference, context: ISecretResolveContext) => Promise<IResolvedSecret>;
  /** Resolves an `azkv://` reference. */
  readonly azkv?: (
    reference: AzureKeyVaultSecretReference,
    context: ISecretResolveContext,
  ) => Promise<IResolvedSecret>;
}
