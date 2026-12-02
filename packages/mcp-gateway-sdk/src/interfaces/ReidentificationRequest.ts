/** What `reidentifications.request` asks: the audit records of one pseudonym and why. */
export interface ReidentificationRequest {
  /** 1 to 100 audit records, `aud_…`, all naming the same pseudonym. */
  readonly auditRecordIds: readonly string[];
  /** Why, 20 to 2,000 characters; the approver judges it. */
  readonly reason: string;
}
