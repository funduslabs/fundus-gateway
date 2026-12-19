/**
 * A started authorization at the target system of an `oauth_per_person`
 * server (`connection-authorizations`): open `authorizationUrl` in the
 * person's browser before `expiresAt`; the gateway's callback stores the
 * connection and returns to "My connections".
 */
export interface IConnectionAuthorization {
  /** `mca_…`. */
  readonly id: string;
  /** The server whose target system the person connects to. */
  readonly serverId: string;
  /** Where the person authorizes. */
  readonly authorizationUrl: string;
  /** Until when the authorization can be completed. */
  readonly expiresAt: string;
}
