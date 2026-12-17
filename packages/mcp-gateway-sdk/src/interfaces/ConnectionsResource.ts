import type { IResult } from "@fundusstack/core";
import type { ApiError, ListOperations, RequestOptions, SortedListInput } from "@fundusstack/api-client";
import type { DeleteConnectionOptions } from "./DeleteConnectionOptions.ts";
import type { VersionedConnection } from "./VersionedConnection.ts";
import type { CreateConnectionAuthorizationOptions } from "./CreateConnectionAuthorizationOptions.ts";
import type { Connection } from "./Connection.ts";
import type { ConnectionAuthorization } from "./ConnectionAuthorization.ts";
import type { ConnectionFilter } from "./ConnectionFilter.ts";

/**
 * The caller's own connections to target systems (`mcp-gateway.use`), "My connections". `list` and `page` take `{ filter?, sort?,
 * pageSize? }`; sort field `connectedAt`, newest first by default.
 */
export interface ConnectionsResource extends ListOperations<SortedListInput<ConnectionFilter>, Connection> {
  /**
   * `POST /v1/connection-authorizations`: starts connecting the caller's
   * account to the target system of an `oauth_per_person` server; `404` for
   * a server the caller may not connect to, `409` `connection_not_required`
   * for another mode.
   */
  readonly create: (
    serverId: string,
    options?: CreateConnectionAuthorizationOptions,
  ) => Promise<IResult<ConnectionAuthorization, ApiError>>;
  /** `GET /v1/connections/{id}`: one of the caller's connections with its `ETag`; `404` for one that is missing or another person's. */
  readonly get: (id: string, options?: RequestOptions) => Promise<IResult<VersionedConnection, ApiError>>;
  /**
   * `DELETE /v1/connections/{id}`: revokes one of the caller's connections,
   * at the target where it offers revocation, and deletes its tokens; `404`
   * for one that is missing or another person's, `412` when it changed
   * since `ifMatch` was read.
   */
  readonly delete: (id: string, options: DeleteConnectionOptions) => Promise<IResult<void, ApiError>>;
}
