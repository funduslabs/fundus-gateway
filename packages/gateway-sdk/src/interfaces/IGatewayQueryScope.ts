/** Whose answers a query key holds: one principal in one tenant. */
export interface IGatewayQueryScope {
  /** The tenant of the session. */
  readonly tenantId: string;
  /** The signed-in principal. */
  readonly principalId: string;
}
