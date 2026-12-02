import type { ListOperations, RequestOptions, SortedListInput } from "@funduslabs/api-client";
import type { RegisterServerOptions } from "./RegisterServerOptions.ts";
import type { ServerChanges } from "./ServerChanges.ts";
import type { ServerFilter } from "./ServerFilter.ts";
import type { Server } from "./Server.ts";
import type { ServerRegistration } from "./ServerRegistration.ts";
import type { ServerWriteOptions } from "./ServerWriteOptions.ts";
import type { Tool } from "./Tool.ts";
import type { ToolListInput } from "./ToolListInput.ts";
import type { VersionedServer } from "./VersionedServer.ts";

/**
 * The tenant's registered MCP servers, `/v1/servers`: read with any console
 * permission, changed with `mcp_gateway.manage_servers`. `list` and `page`
 * take `{ filter?, sort?, pageSize? }`; sort fields `createdAt`, `name`.
 */
export interface ServersResource extends ListOperations<SortedListInput<ServerFilter>, Server> {
  /**
   * `POST /v1/servers`: registers a server and discovers its tools;
   * `409` `gateway_not_provisioned` or `server_prefix_taken`, `422`
   * `server_url_refused` or `discovery_failed`.
   */
  readonly register: (
    registration: ServerRegistration,
    options?: RegisterServerOptions,
  ) => Promise<VersionedServer>;
  /** `GET /v1/servers/{id}`: one server with its `ETag`; `404` when it is missing or not readable. */
  readonly get: (id: string, options?: RequestOptions) => Promise<VersionedServer>;
  /**
   * `PATCH /v1/servers/{id}`: changes it with `If-Match`; a new URL discovers
   * the tools again. `{ status: "blocked" }` blocks an approved server and
   * `{ status: "approved" }` unblocks it (`mcp_gateway.approve_servers`);
   * any other transition is `409` `server_status_transition_forbidden`.
   */
  readonly update: (
    id: string,
    changes: ServerChanges,
    options: ServerWriteOptions,
  ) => Promise<VersionedServer>;
  /** `DELETE /v1/servers/{id}`: removes it with its tools, with `If-Match`. */
  readonly remove: (id: string, options: ServerWriteOptions) => Promise<void>;
  /** `GET /v1/servers/{id}/tools`: its tools as the last discovery found them, by name; sort field `name`. */
  readonly tools: (id: string) => ListOperations<ToolListInput, Tool>;
}
