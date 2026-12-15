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
  /** The address it listens on; `127.0.0.1` by default, `0.0.0.0` in a container other containers call. */
  readonly host?: string;
  /** The port it listens on; any free one by default. */
  readonly port?: number;
  /** Its issuer, where its clients reach it; `http://<host>:<port>` by default. */
  readonly origin?: string;
}
