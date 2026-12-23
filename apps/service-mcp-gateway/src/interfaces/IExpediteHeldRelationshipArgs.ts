/** What `expediteHeldRelationship` needs. */
export interface IExpediteHeldRelationshipArgs {
  /** The tenant whose relationship changes are held up. */
  readonly tenantId: string;
  /** The messages that wait for the older one; the one made due is none of them. */
  readonly messageIds: readonly string[];
  /** The attempts after which a message is `dead` (`outbox.maxAttempts`). */
  readonly maxAttempts: number;
}
