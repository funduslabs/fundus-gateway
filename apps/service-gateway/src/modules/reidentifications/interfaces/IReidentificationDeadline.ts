/** A deadline the sweeper found due: the tenant and the re-identification. */
export interface IReidentificationDeadline {
  /** The tenant of the row. */
  readonly tenantId: string;
  /** UUIDv7. */
  readonly reidentificationId: string;
}
