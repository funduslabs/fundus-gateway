import { attempt } from "@fundusstack/core";
import type { VaultLease } from "@fundusstack/secrets-vault";
import type { IHoldLeaseArgs } from "../interfaces/IHoldLeaseArgs.ts";
import { errorFieldsOf } from "./errorFieldsOf.ts";

/** Share of a lease's remaining time after which it is renewed. */
const RENEW_AT_SHARE = 0.5;

/** The longest delay a Node.js timer holds. */
const MAX_TIMER_MS = 2 ** 31 - 1;

/**
 * When to renew a lease next: after half of its remaining time, unless that
 * is past `limitMs` after it was issued.
 *
 * @param expiresAt - When the lease ends now.
 * @param input - When it was issued and the longest hold in milliseconds.
 * @returns The timer's delay in milliseconds, or `undefined` when it is not renewed again.
 */
function renewDelayOf(
  expiresAt: Date,
  input: { readonly issuedAt: number; readonly limitMs: number },
): number | undefined {
  const delayMs = Math.floor((expiresAt.getTime() - Date.now()) * RENEW_AT_SHARE);
  if (Date.now() + delayMs - input.issuedAt > input.limitMs) return undefined;
  return Math.min(Math.max(delayMs, 0), MAX_TIMER_MS);
}

/**
 * Renews the lease once, asking for its first lifetime again; a failure is
 * logged with the reference and the provider's code, never the lease id.
 *
 * @param input - The Vault provider, the lease, its tenant and reference and the logger.
 * @param lifetimeMs - The lease's first lifetime in milliseconds; none asks for Vault's default.
 * @returns The renewed lease, or `undefined` when the renewal failed.
 */
async function renewOnce(input: IHoldLeaseArgs, lifetimeMs: number): Promise<VaultLease | undefined> {
  const { tenantId } = input;
  const renewed = await attempt(() =>
    input.vault.renewLease(
      { leaseId: input.lease.id, ...(lifetimeMs > 0 ? { increment: lifetimeMs } : {}) },
      { tenantId },
    ),
  );
  if (renewed.isOk) return renewed.value;
  input.logger.warn("dynamic secret lease not renewed", {
    tenantId,
    reference: input.reference,
    ...errorFieldsOf(renewed.error),
  });
  return undefined;
}

/**
 * Revokes the lease; a failure is logged with the reference and the provider's code, never the lease id.
 *
 * @param input - The Vault provider, the lease, its tenant and reference and the logger.
 * @returns Nothing.
 */
async function revoke(input: IHoldLeaseArgs): Promise<void> {
  const { tenantId } = input;
  const revoked = await attempt(() => input.vault.revokeLease({ leaseId: input.lease.id }, { tenantId }));
  if (revoked.isOk) return;
  input.logger.warn("dynamic secret lease not revoked", {
    tenantId,
    reference: input.reference,
    ...errorFieldsOf(revoked.error),
  });
}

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
export function holdLease(input: IHoldLeaseArgs): () => Promise<void> {
  const { lease } = input;
  const issuedAt = Date.now();
  const lifetimeMs = Math.max(lease.expiresAt.getTime() - issuedAt, 0);
  let timer: NodeJS.Timeout | undefined;
  let renewing: Promise<void> = Promise.resolve();
  let isReleased = false;
  const schedule = (expiresAt: Date, isRenewable: boolean): void => {
    if (!isRenewable || isReleased) return;
    const delayMs = renewDelayOf(expiresAt, { issuedAt, limitMs: input.limitMs });
    if (delayMs === undefined) return;
    timer = setTimeout(() => {
      renewing = renew();
    }, delayMs);
    timer.unref();
  };
  const renew = async (): Promise<void> => {
    const renewed = await renewOnce(input, lifetimeMs);
    if (renewed !== undefined) schedule(renewed.expiresAt, renewed.renewable);
  };
  schedule(lease.expiresAt, lease.renewable);
  return async () => {
    if (isReleased) return;
    isReleased = true;
    clearTimeout(timer);
    // A renewal in flight finishes first, so it cannot outlive the revocation.
    await renewing;
    await revoke(input);
  };
}
