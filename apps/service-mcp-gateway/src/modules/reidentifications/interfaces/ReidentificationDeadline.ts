/** A deadline the sweeper found due: the tenant and the re-identification. */
export interface ReidentificationDeadline {
  /** The tenant of the row. */
  readonly tenantId: string;
  /** UUIDv7. */
  readonly reidentificationId: string;
}
