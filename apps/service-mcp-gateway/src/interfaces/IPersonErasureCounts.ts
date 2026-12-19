/** What the erasure of a person changed, by kind: the data of `mcp-gateway.person.erased`. */
export interface IPersonErasureCounts {
  /** Grants revoked. */
  readonly grantCount: number;
  /** Kill switches ended. */
  readonly killSwitchCount: number;
  /** Connections revoked. */
  readonly connectionCount: number;
  /** Open re-identifications closed as `subject_erased`. */
  readonly reidentificationCount: number;
}
