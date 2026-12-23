/**
 * The oldest pending relationship change of a tenant, which waits in backoff
 * and holds up every younger one, as it was before it was made due early.
 */
export interface IHeldRelationshipChange {
  /** The tenant of the message. */
  readonly tenantId: string;
  /** The ID of the outbox message. */
  readonly id: string;
  /** The delivery attempts it had used. */
  readonly attempts: number;
  /** When it would have been due. */
  readonly availableAt: Date;
}
