import type { IResult } from "@fundusstack/core";
import type {
  IApiError,
  IListOperations,
  IRequestSettings,
  ISortedListSelection,
} from "@fundusstack/api-client";
import type { IApplyRecommendedPermissionsArgs } from "./IApplyRecommendedPermissionsArgs.ts";
import type { IRecommendedPermissions } from "./IRecommendedPermissions.ts";
import type { IRecommendedPermissionGrant } from "./IRecommendedPermissionGrant.ts";
import type { ICreateServerArgs } from "./ICreateServerArgs.ts";
import type { IServerChanges } from "./IServerChanges.ts";
import type { IServerCredentialsChanges } from "./IServerCredentialsChanges.ts";
import type { IServerFilter } from "./IServerFilter.ts";
import type { IServer } from "./IServer.ts";
import type { IServerRegistration } from "./IServerRegistration.ts";
import type { IServerWrite } from "./IServerWrite.ts";
import type { ITool } from "./ITool.ts";
import type { IToolListSelection } from "./IToolListSelection.ts";
import type { IVersionedServer } from "./IVersionedServer.ts";
import type { IVersionedServerCredentials } from "./IVersionedServerCredentials.ts";

/**
 * The tenant's registered MCP servers, `/v1/servers`: read with any console
 * permission, changed with `mcp-gateway.manage_servers`. `list` and `page`
 * take `{ filter?, sort?, pageSize? }`; sort fields `createdAt`, `name`.
 */
export interface IServersResource extends IListOperations<ISortedListSelection<IServerFilter>, IServer> {
  /**
   * `POST /v1/servers`: registers a server, from a catalog template or not, and discovers its tools;
   * `409` `gateway_not_provisioned` or `server_prefix_taken`, `422`
   * `server_url_refused` or `discovery_failed`.
   */
  readonly create: (
    registration: IServerRegistration,
    options?: ICreateServerArgs,
  ) => Promise<IResult<IVersionedServer, IApiError>>;
  /** `GET /v1/servers/{id}`: one server with its `ETag`; `404` when it is missing or not readable. */
  readonly get: (id: string, options?: IRequestSettings) => Promise<IResult<IVersionedServer, IApiError>>;
  /**
   * `PATCH /v1/servers/{id}`: changes it with `If-Match`; a new URL discovers
   * the tools again. `{ status: "blocked" }` blocks an approved server and
   * `{ status: "approved" }` unblocks it (`mcp-gateway.approve_servers`), each
   * with an optional `reason` the server keeps as `statusReason`;
   * any other transition is `409` `server_status_transition_forbidden`.
   * `{ isObserved: true }` switches observe mode on and `{ isObserved: false }`
   * off (`mcp-gateway.approve_servers`).
   */
  readonly update: (
    id: string,
    changes: IServerChanges,
    options: IServerWrite,
  ) => Promise<IResult<IVersionedServer, IApiError>>;
  /** `DELETE /v1/servers/{id}`: removes it with its tools, with `If-Match`. */
  readonly delete: (id: string, options: IServerWrite) => Promise<IResult<void, IApiError>>;
  /**
   * `GET /v1/servers/{id}/credentials`: its credential configuration with its
   * `ETag` (`mcp_gateway/server#manage`): the mode and, where it has one, the
   * secret reference and how the credential is sent. Never a value.
   */
  readonly credentials: (
    id: string,
    options?: IRequestSettings,
  ) => Promise<IResult<IVersionedServerCredentials, IApiError>>;
  /**
   * `PATCH /v1/servers/{id}/credentials`: sets or removes the secret
   * reference of a `secret_reference` or `dynamic_secret` server, or the
   * secret of a `stored_secret` server, with
   * `If-Match`; a server waiting for it is discovered again. `409`
   * `credentials_not_configurable` or `secret_storage_unavailable`, `422` `secret_provider_missing`,
   * `credential_unavailable` or `discovery_failed`.
   */
  readonly updateCredentials: (
    id: string,
    changes: IServerCredentialsChanges,
    options: IServerWrite,
  ) => Promise<IResult<IVersionedServerCredentials, IApiError>>;
  /** `GET /v1/servers/{id}/tools`: its tools as the last discovery found them, by name; sort field `name`. */
  readonly tools: (id: string) => IListOperations<IToolListSelection, ITool>;
  /**
   * `GET /v1/servers/{id}/recommended-permissions`: the recommendations of
   * the server's catalog template, resolved against its tools; empty without a template.
   */
  readonly recommendedPermissions: (
    id: string,
    options?: IRequestSettings,
  ) => Promise<IResult<IRecommendedPermissions, IApiError>>;
  /**
   * `POST /v1/servers/{id}/apply-recommended-permissions`: grants the
   * accepted recommendations to the users and teams chosen for each, with
   * the `etag` of `recommendedPermissions` as `ifMatch`, and answers the
   * server; `422` `grantee_unknown`, `409` `server_without_template` or `server_tools_not_discovered`.
   */
  readonly applyRecommendedPermissions: (
    id: string,
    grants: readonly IRecommendedPermissionGrant[],
    options: IApplyRecommendedPermissionsArgs,
  ) => Promise<IResult<IVersionedServer, IApiError>>;
}
