/**
 * A re-identification's request: the audit records it
 * cites as the occasion the approver judges. The pseudonym is the subject.
 */
export interface IReidentificationApprovalSnapshot {
  /** UUIDv7, as cited. */
  readonly auditRecordIds: readonly string[];
}
