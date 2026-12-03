import { isFundusError, type Logger } from "@funduslabs/core";
import type { VaultLease, VaultSecretProvider } from "@funduslabs/secrets-vault";

/** Share of a lease's remaining time after which it is renewed. */
const RENEW_AT_SHARE = 0.5;

/** The longest delay a Node.js timer holds. */
const MAX_TIMER_MS = 2 ** 31 - 1;

/** The provider's code of a failed renewal or revocation, for the log. */
function reasonOf(error: unknown): string {
  return isFundusError(error) ? error.code : "unexpected_error";
}

/**
 * Holds the lease of a dynamic secret while its upstream operation runs
 * (ADR 0029 §3): renews it, while Vault says it is renewable, after half
 * of its remaining time, asking for
 * its first lifetime again, until it is released or `limitMs` after it
 * was issued (an operation never runs longer; a holder that forgot to
 * release lets it end at its TTL), and returns the release, which revokes
 * it once. A renewal or revocation that fails is logged with the
 * reference and the provider's code, never the lease id, and the lease
 * ends at its TTL.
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
  let released = false;
  const schedule = (expiresAt: Date, renewable: boolean): void => {
    if (!renewable || released) return;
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
    try {
      const renewed = await vault.renewLease(
        { leaseId: lease.id, ...(lifetimeMs > 0 ? { increment: lifetimeMs } : {}) },
        { tenantId },
      );
      schedule(renewed.expiresAt, renewed.renewable);
    } catch (error) {
      logger.warn("dynamic secret lease not renewed", { tenantId, reference, reason: reasonOf(error) });
    }
  };
  schedule(lease.expiresAt, lease.renewable);
  return async () => {
    if (released) return;
    released = true;
    clearTimeout(timer);
    // A renewal in flight finishes first, so it cannot outlive the revocation.
    await renewing;
    try {
      await vault.revokeLease({ leaseId: lease.id }, { tenantId });
    } catch (error) {
      logger.warn("dynamic secret lease not revoked", { tenantId, reference, reason: reasonOf(error) });
    }
  };
}
