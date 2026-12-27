import type { IResult } from "@fundusstack/platform-sdk/core";
import type {
  IApiError,
  IListOperations,
  IRequestSettings,
  ISortedListSelection,
} from "@fundusstack/platform-sdk/api";
import type { IDeleteConnectionArgs } from "./IDeleteConnectionArgs.ts";
import type { IVersionedConnection } from "./IVersionedConnection.ts";
import type { ICreateConnectionAuthorizationArgs } from "./ICreateConnectionAuthorizationArgs.ts";
import type { IConnection } from "./IConnection.ts";
import type { IConnectionAuthorization } from "./IConnectionAuthorization.ts";
import type { IConnectionFilter } from "./IConnectionFilter.ts";

/**
 * The caller's own connections to target systems (`mcp-gateway.use`), "My connections". `list` and `page` take `{ filter?, sort?,
 * pageSize? }`; sort field `connectedAt`, newest first by default.
 */
export interface IConnectionsResource extends IListOperations<
  ISortedListSelection<IConnectionFilter>,
  IConnection
> {
  /**
   * `POST /v1/connection-authorizations`: starts connecting the caller's
   * account to the target system of an `oauth_per_person` server; `404` for
   * a server the caller may not connect to, `409` `connection_not_required`
   * for another mode.
   */
  readonly create: (
    serverId: string,
    options?: ICreateConnectionAuthorizationArgs,
  ) => Promise<IResult<IConnectionAuthorization, IApiError>>;
  /** `GET /v1/connections/{id}`: one of the caller's connections with its `ETag`; `404` for one that is missing or another person's. */
  readonly get: (id: string, options?: IRequestSettings) => Promise<IResult<IVersionedConnection, IApiError>>;
  /**
   * `DELETE /v1/connections/{id}`: revokes one of the caller's connections,
   * at the target where it offers revocation, and deletes its tokens; `404`
   * for one that is missing or another person's, `412` when it changed
   * since `ifMatch` was read.
   */
  readonly delete: (id: string, options: IDeleteConnectionArgs) => Promise<IResult<void, IApiError>>;
}
