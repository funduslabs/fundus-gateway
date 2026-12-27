/**
 * Who a record names: a user by pseudonym, a
 * service account by its id, with the OAuth application acting for it.
 */
export interface ICallPrincipal {
  /** `user` or `service_account`. */
  readonly type: "user" | "service_account";
  /** `psn_…` for a user, the id for a service account. */
  readonly id: string;
  /** The OAuth application that acts for them, or `SESSION_CLIENT_ID` for a call from the console. */
  readonly clientId?: string;
  /** The client's number in the tenant (`audit_client`), when a client acts for them. */
  readonly clientNumber?: number;
}
