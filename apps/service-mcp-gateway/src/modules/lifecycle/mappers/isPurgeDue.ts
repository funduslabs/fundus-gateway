import type { TenantLicense } from "../interfaces/TenantLicense.ts";

/**
 * Whether `license.data_purge_due` may purge the tenant's data (ADR 0003
 * §5.3): the license the event names still gives no access and reports the
 * event's `dataRetainedUntil`, which has passed. An event of an earlier
 * expiry, or one delivered again after a renewal, does not purge.
 */
export function isPurgeDue(input: {
  readonly license: TenantLicense;
  readonly licenseId: string;
  readonly dataRetainedUntil: string | undefined;
  readonly now: Date;
}): boolean {
  const { license } = input;
  if (license.access || license.id !== input.licenseId) return false;
  if (license.dataRetainedUntil === null || input.dataRetainedUntil === undefined) return false;
  const until = Date.parse(input.dataRetainedUntil);
  return license.dataRetainedUntil.getTime() === until && until <= input.now.getTime();
}
