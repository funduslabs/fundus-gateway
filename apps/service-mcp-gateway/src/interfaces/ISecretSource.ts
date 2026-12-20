import type { IResult } from "@fundusstack/core";
import type { IRequestError } from "@fundusstack/server";
import type { ISecretResolveContext } from "@fundusstack/secrets";
import type { IAcquiredSecret } from "./IAcquiredSecret.ts";

/**
 * The secret providers of the gateway behind one interface: stored secrets (Vault KV, Azure Key Vault, `static`) are
 * resolved, dynamic secrets of Vault issued with a lease the holder
 * releases.
 */
export interface ISecretSource {
  /** Whether the reference names a dynamic secret: a `vault://` reference on a `dynamic` mount of the configured Vault. */
  isDynamic(reference: string): boolean;
  /** Resolves a stored secret, or issues a dynamic one, for the tenant; an error with the provider's code otherwise. */
  acquire(
    reference: string,
    context: ISecretResolveContext,
  ): Promise<IResult<IAcquiredSecret, IRequestError>>;
}
