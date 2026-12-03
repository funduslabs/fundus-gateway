import type { SecretResolveContext } from "@funduslabs/secrets";
import type { AcquiredSecret } from "./AcquiredSecret.ts";

/**
 * The secret providers of the gateway behind one interface (ADR 0019,
 * ADR 0029): stored secrets (Vault KV, Azure Key Vault, `static`) are
 * resolved, dynamic secrets of Vault issued with a lease the holder
 * releases.
 */
export interface SecretSource {
  /** Whether the reference names a dynamic secret: a `vault://` reference on a `dynamic` mount of the configured Vault. */
  isDynamic(reference: string): boolean;
  /** Resolves a stored secret, or issues a dynamic one, for the tenant; a `FundusError` with the provider's code otherwise. */
  acquire(reference: string, context: SecretResolveContext): Promise<AcquiredSecret>;
}
