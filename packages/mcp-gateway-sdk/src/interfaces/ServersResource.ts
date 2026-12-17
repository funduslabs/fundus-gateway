import type { IResult } from "@fundusstack/core";
import type { ApiError, ListOperations, RequestOptions, SortedListInput } from "@fundusstack/api-client";
import type { ApplyRecommendedPermissionsOptions } from "./ApplyRecommendedPermissionsOptions.ts";
import type { RecommendedPermissions } from "./RecommendedPermissions.ts";
import type { RecommendedPermissionGrant } from "./RecommendedPermissionGrant.ts";
import type { CreateServerOptions } from "./CreateServerOptions.ts";
import type { ServerChanges } from "./ServerChanges.ts";
import type { ServerCredentialsChanges } from "./ServerCredentialsChanges.ts";
import type { ServerFilter } from "./ServerFilter.ts";
import type { Server } from "./Server.ts";
import type { ServerRegistration } from "./ServerRegistration.ts";
import type { ServerWriteOptions } from "./ServerWriteOptions.ts";
import type { Tool } from "./Tool.ts";
import type { ToolListInput } from "./ToolListInput.ts";
import type { VersionedServer } from "./VersionedServer.ts";
import type { VersionedServerCredentials } from "./VersionedServerCredentials.ts";

/**
 * The tenant's registered MCP servers, `/v1/servers`: read with any console
 * permission, changed with `mcp-gateway.manage_servers`. `list` and `page`
 * take `{ filter?, sort?, pageSize? }`; sort fields `createdAt`, `name`.
 */
export interface ServersResource extends ListOperations<SortedListInput<ServerFilter>, Server> {
  /**
   * `POST /v1/servers`: registers a server, from a catalog template or not, and discovers its tools;
   * `409` `gateway_not_provisioned` or `server_prefix_taken`, `422`
   * `server_url_refused` or `discovery_failed`.
   */
  readonly create: (
    registration: ServerRegistration,
    options?: CreateServerOptions,
  ) => Promise<IResult<VersionedServer, ApiError>>;
  /** `GET /v1/servers/{id}`: one server with its `ETag`; `404` when it is missing or not readable. */
  readonly get: (id: string, options?: RequestOptions) => Promise<IResult<VersionedServer, ApiError>>;
  /**
   * `PATCH /v1/servers/{id}`: changes it with `If-Match`; a new URL discovers
   * the tools again. `{ status: "blocked" }` blocks an approved server and
   * `{ status: "approved" }` unblocks it (`mcp-gateway.approve_servers`), each
   * with an optional `reason` the server keeps as `statusReason`;
   * any other transition is `409` `server_status_transition_forbidden`.
   * `{ observed: true }` switches observe mode on and `{ observed: false }`
   * off (`mcp-gateway.approve_servers`).
   */
  readonly update: (
    id: string,
    changes: ServerChanges,
    options: ServerWriteOptions,
  ) => Promise<IResult<VersionedServer, ApiError>>;
  /** `DELETE /v1/servers/{id}`: removes it with its tools, with `If-Match`. */
  readonly delete: (id: string, options: ServerWriteOptions) => Promise<IResult<void, ApiError>>;
  /**
   * `GET /v1/servers/{id}/credentials`: its credential configuration with its
   * `ETag` (`mcp_gateway/server#manage`): the mode and, where it has one, the
   * secret reference and how the credential is sent. Never a value.
   */
  readonly credentials: (
    id: string,
    options?: RequestOptions,
  ) => Promise<IResult<VersionedServerCredentials, ApiError>>;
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
    changes: ServerCredentialsChanges,
    options: ServerWriteOptions,
  ) => Promise<IResult<VersionedServerCredentials, ApiError>>;
  /** `GET /v1/servers/{id}/tools`: its tools as the last discovery found them, by name; sort field `name`. */
  readonly tools: (id: string) => ListOperations<ToolListInput, Tool>;
  /**
   * `GET /v1/servers/{id}/recommended-permissions`: the recommendations of
   * the server's catalog template, resolved against its tools; empty without a template.
   */
  readonly recommendedPermissions: (
    id: string,
    options?: RequestOptions,
  ) => Promise<IResult<RecommendedPermissions, ApiError>>;
  /**
   * `POST /v1/servers/{id}/apply-recommended-permissions`: grants the
   * accepted recommendations to the users and teams chosen for each, with
   * the `etag` of `recommendedPermissions` as `ifMatch`, and answers the
   * server; `422` `grantee_unknown`, `409` `server_without_template` or `server_tools_not_discovered`.
   */
  readonly applyRecommendedPermissions: (
    id: string,
    grants: readonly RecommendedPermissionGrant[],
    options: ApplyRecommendedPermissionsOptions,
  ) => Promise<IResult<VersionedServer, ApiError>>;
}
