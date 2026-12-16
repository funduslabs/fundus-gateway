import type { ListOperations, RequestOptions, SortedListInput } from "@fundusstack/api-client";
import type { CreateVirtualServerOptions } from "./CreateVirtualServerOptions.ts";
import type { VersionedVirtualServer } from "./VersionedVirtualServer.ts";
import type { VirtualServer } from "./VirtualServer.ts";
import type { VirtualServerChanges } from "./VirtualServerChanges.ts";
import type { VirtualServerCreation } from "./VirtualServerCreation.ts";
import type { VirtualServerFilter } from "./VirtualServerFilter.ts";
import type { VirtualServerWriteOptions } from "./VirtualServerWriteOptions.ts";

/**
 * The tenant's virtual servers, `/v1/virtual-servers`: bundles of tools of
 * several servers under one MCP URL, read and changed with
 * `mcp-gateway.manage_servers`. `list` and `page` take
 * `{ filter?, sort?, pageSize? }`; sort fields `createdAt`, `name`.
 */
export interface VirtualServersResource extends ListOperations<
  SortedListInput<VirtualServerFilter>,
  VirtualServer
> {
  /**
   * `POST /v1/virtual-servers`: creates a virtual server from tools of
   * approved servers; `409` `virtual_server_slug_taken`, `422`
   * `tool_not_selectable`.
   */
  readonly create: (
    creation: VirtualServerCreation,
    options?: CreateVirtualServerOptions,
  ) => Promise<VersionedVirtualServer>;
  /** `GET /v1/virtual-servers/{id}`: one virtual server with its tools and `ETag`; `404` when it is missing or not readable. */
  readonly get: (id: string, options?: RequestOptions) => Promise<VersionedVirtualServer>;
  /**
   * `PATCH /v1/virtual-servers/{id}`: changes it with `If-Match`; `tools`
   * replaces the selection (`409` `exposed_name_taken`, `422`
   * `tool_not_selectable`).
   */
  readonly update: (
    id: string,
    changes: VirtualServerChanges,
    options: VirtualServerWriteOptions,
  ) => Promise<VersionedVirtualServer>;
  /** `DELETE /v1/virtual-servers/{id}`: deletes it with its selection, with `If-Match`; the servers and tools stay. */
  readonly delete: (id: string, options: VirtualServerWriteOptions) => Promise<void>;
}
