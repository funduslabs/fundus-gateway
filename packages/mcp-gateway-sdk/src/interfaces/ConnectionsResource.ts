import type { AuthorizeConnectionOptions } from "./AuthorizeConnectionOptions.ts";
import type { ConnectionAuthorization } from "./ConnectionAuthorization.ts";

/** The caller's own connections to target systems (`mcp_gateway.use`, ADR 0025). */
export interface ConnectionsResource {
  /**
   * `POST /v1/connection-authorizations`: starts connecting the caller's
   * account to the target system of an `oauth_per_person` server; `404` for
   * a server the caller may not connect to, `409` `connection_not_required`
   * for another mode.
   */
  readonly authorize: (
    serverId: string,
    options?: AuthorizeConnectionOptions,
  ) => Promise<ConnectionAuthorization>;
}
