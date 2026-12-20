import type { ILogger } from "@fundusstack/core";
import type { VaultLease, VaultSecretProvider } from "@fundusstack/secrets-vault";

/** What `holdLease` needs: the Vault provider, the lease, its tenant and reference, the longest hold and the logger. */
export interface IHoldLeaseArgs {
  /** The Vault provider that issued the lease. */
  readonly vault: VaultSecretProvider;
  /** The lease of the dynamic secret. */
  readonly lease: VaultLease;
  /** The tenant the secret was resolved for. */
  readonly tenantId: string;
  /** The secret's reference, logged instead of the lease id. */
  readonly reference: string;
  /** The longest hold after the lease was issued, in milliseconds. */
  readonly limitMs: number;
  /** The logger of a failed renewal or revocation. */
  readonly logger: ILogger;
}
