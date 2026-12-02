/** A definition check this replica claimed: the tenant of its row and the server to check. */
export interface DefinitionCheckClaim {
  /** From the schedule row the gateway wrote in a transaction of this tenant. */
  readonly tenantId: string;
  /** `srv_…`. */
  readonly serverId: string;
  /** This claim's token; the result counts only while the schedule row still holds it. */
  readonly leaseToken: string;
}
