/** The connection to revoke and what to do once it is revoked. */
export interface IUseRevokeConnectionArgs {
  /** The connection. */
  readonly connectionId: string;
  /** The name of its server, for the toast. */
  readonly serverName: string;
  /** Called once the gateway took the revocation. */
  readonly onRevoked: () => void;
}
