/** How a connection ended for which the browser was at the target system, as the query of the page says. */
export interface IConnectionOutcome {
  /** Whether the gateway connected the account. */
  readonly isConnected: boolean;
  /** Why the connection did not complete. */
  readonly error: string | undefined;
}
