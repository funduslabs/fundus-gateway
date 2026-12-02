/**
 * Who a record and its event name (ADR 0003 §2): a user by pseudonym, a
 * service account by its id, with the OAuth application acting for it.
 */
export interface CallPrincipal {
  /** `user` or `service_account`. */
  readonly type: "user" | "service_account";
  /** `psn_…` for a user, `sac_…` for a service account. */
  readonly id: string;
  /** The OAuth application of the JWT's `act`, when there is one. */
  readonly clientId?: string;
}
