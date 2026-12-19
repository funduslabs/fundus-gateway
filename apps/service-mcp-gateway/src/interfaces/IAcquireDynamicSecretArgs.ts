import type { Logger } from "@fundusstack/core";
import type { SecretResolveContext, VaultSecretReference } from "@fundusstack/secrets";
import type { VaultSecretProvider } from "@fundusstack/secrets-vault";

/** What `acquireDynamicSecret` needs: the Vault provider, the reference, the caller's context, the longest hold and the logger. */
export interface IAcquireDynamicSecretArgs {
  /** The Vault provider that issues the secret. */
  readonly vault: VaultSecretProvider;
  /** The reference as written. */
  readonly reference: string;
  /** The parsed reference on a `dynamic` mount. */
  readonly dynamic: VaultSecretReference;
  /** The caller's tenant and signal. */
  readonly context: SecretResolveContext;
  /** The longest hold of the lease after it was issued, in milliseconds. */
  readonly limitMs: number;
  /** The logger of the lease's holder. */
  readonly logger: Logger;
}
