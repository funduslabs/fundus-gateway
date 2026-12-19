/**
 * Who a record names: a user by pseudonym, a
 * service account by its id, with the OAuth application acting for it.
 */
export interface ICallPrincipal {
  /** `user` or `service_account`. */
  readonly type: "user" | "service_account";
  /** `psn_…` for a user, the id for a service account. */
  readonly id: string;
  /** The OAuth application of the JWT's `act`, when there is one. */
  readonly clientId?: string;
  /** The client's number in the tenant (`audit_client`), when there is a client. */
  readonly clientNumber?: number;
}
