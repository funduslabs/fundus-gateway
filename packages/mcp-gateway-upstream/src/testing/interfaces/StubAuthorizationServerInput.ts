import type { StubClient } from "./StubClient.ts";

/** Input of `startStubAuthorizationServer`. */
export interface StubAuthorizationServerInput {
  /** Clients registered beforehand; more register through `/register`. */
  readonly clients?: readonly StubClient[];
  /** `false` leaves out Dynamic Client Registration; offered by default. */
  readonly registration?: boolean;
  /** Seconds an access token lives (`expires_in`); 3600 by default. */
  readonly accessTokenLifetime?: number;
  /** `scopes_supported` of the metadata; `read` by default. */
  readonly scopes?: readonly string[];
}
