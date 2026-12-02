/** A deadline the sweeper found due: the tenant and the re-identification. */
export interface ReidentificationDeadline {
  /** The tenant of the row. */
  readonly tenantId: string;
  /** `rid_…`. */
  readonly reidentificationId: string;
}
