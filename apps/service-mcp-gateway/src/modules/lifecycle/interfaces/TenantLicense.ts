/** The tenant's license of the gateway as the platform reports it now. */
export interface TenantLicense {
  /** The license id (`lic_…`). */
  readonly id: string;
  /** Whether it gives access: `trial`, `active`, or `cancelled` before its end. */
  readonly access: boolean;
  /** Until when the platform keeps the tenant's data after expiry; `null` before. */
  readonly dataRetainedUntil: Date | null;
}
