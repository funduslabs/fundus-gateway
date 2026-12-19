import { attempt, type Logger } from "@fundusstack/core";
import type { VaultLease, VaultSecretProvider } from "@fundusstack/secrets-vault";
import { errorFieldsOf } from "./errorFieldsOf.ts";

/** Share of a lease's remaining time after which it is renewed. */
const RENEW_AT_SHARE = 0.5;

/** The longest delay a Node.js timer holds. */
const MAX_TIMER_MS = 2 ** 31 - 1;

/**
 * Holds the lease of a dynamic secret while its upstream operation runs: renews it, while Vault says it is renewable, after half
 * of its remaining time, asking for
 * its first lifetime again, until it is released or `limitMs` after it
 * was issued (an operation never runs longer; a holder that forgot to
 * release lets it end at its TTL), and returns the release, which revokes
 * it once. A renewal or revocation that fails is logged with the
 * reference and the provider's code, never the lease id, and the lease
 * ends at its TTL.
 *
 * @param input - The Vault provider, the lease, its tenant and reference, the longest hold in ms and the logger.
 * @returns The release, which stops renewing and revokes the lease; calling it again does nothing.
 */
export function holdLease(input: {
  readonly vault: VaultSecretProvider;
  readonly lease: VaultLease;
  readonly tenantId: string;
  readonly reference: string;
  readonly limitMs: number;
  readonly logger: Logger;
}): () => Promise<void> {
  const { vault, lease, tenantId, reference, logger } = input;
  const issuedAt = Date.now();
  const lifetimeMs = Math.max(lease.expiresAt.getTime() - issuedAt, 0);
  let timer: NodeJS.Timeout | undefined;
  let renewing: Promise<void> = Promise.resolve();
  let isReleased = false;
  const schedule = (expiresAt: Date, isRenewable: boolean): void => {
    if (!isRenewable || isReleased) return;
    const delayMs = Math.floor((expiresAt.getTime() - Date.now()) * RENEW_AT_SHARE);
    if (Date.now() + delayMs - issuedAt > input.limitMs) return;
    timer = setTimeout(
      () => {
        renewing = renew();
      },
      Math.min(Math.max(delayMs, 0), MAX_TIMER_MS),
    );
    timer.unref();
  };
  const renew = async (): Promise<void> => {
    const renewed = await attempt(() =>
      vault.renewLease(
        { leaseId: lease.id, ...(lifetimeMs > 0 ? { increment: lifetimeMs } : {}) },
        { tenantId },
      ),
    );
    if (renewed.isOk) schedule(renewed.value.expiresAt, renewed.value.renewable);
    else
      logger.warn("dynamic secret lease not renewed", {
        tenantId,
        reference,
        ...errorFieldsOf(renewed.error),
      });
  };
  schedule(lease.expiresAt, lease.renewable);
  return async () => {
    if (isReleased) return;
    isReleased = true;
    clearTimeout(timer);
    // A renewal in flight finishes first, so it cannot outlive the revocation.
    await renewing;
    const revoked = await attempt(() => vault.revokeLease({ leaseId: lease.id }, { tenantId }));
    if (!revoked.isOk) {
      logger.warn("dynamic secret lease not revoked", {
        tenantId,
        reference,
        ...errorFieldsOf(revoked.error),
      });
    }
  };
}
