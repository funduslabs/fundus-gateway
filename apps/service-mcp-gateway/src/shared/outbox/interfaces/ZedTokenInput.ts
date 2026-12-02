/**
 * The ZedToken of an applied relationship change, for the module that owns
 * the resource.
 */
export interface ZedTokenInput {
  /** Tenant of the outbox message the change was queued in. */
  readonly tenantId: string;
  /** Id of the resource the change was queued with (`<type>:<id>` without the type). */
  readonly resourceId: string;
  /** The `Fundus-ZedToken` of the write. */
  readonly zedToken: string;
}
