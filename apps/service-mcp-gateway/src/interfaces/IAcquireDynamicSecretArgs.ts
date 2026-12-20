import type { ILogger } from "@fundusstack/core";
import type { ISecretReference, ISecretResolveContext } from "@fundusstack/secrets";
import type { VaultSecretProvider } from "@fundusstack/secrets-vault";

/** What `acquireDynamicSecret` needs: the Vault provider, the reference, the caller's context, the longest hold and the logger. */
export interface IAcquireDynamicSecretArgs {
  /** The Vault provider that issues the secret. */
  readonly vault: VaultSecretProvider;
  /** The reference as written. */
  readonly reference: string;
  /** The parsed reference on a `dynamic` mount. */
  readonly dynamic: ISecretReference;
  /** The caller's tenant and signal. */
  readonly context: ISecretResolveContext;
  /** The longest hold of the lease after it was issued, in milliseconds. */
  readonly limitMs: number;
  /** The logger of the lease's holder. */
  readonly logger: ILogger;
}
