/** What `openReidentification` needs: the requester, the pseudonym, the reason and the cited audit records. */
export interface IOpenReidentificationArgs {
  /** The person who asks. */
  readonly requester: { readonly type: "user"; readonly id: string };
  /** The pseudonym the cited records name. */
  readonly pseudonym: string;
  /** Why the person asks. */
  readonly reason: string;
  /** The cited audit records. */
  readonly auditRecordIds: readonly string[];
}
