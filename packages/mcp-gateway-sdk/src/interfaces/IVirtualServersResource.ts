import type { IResult } from "@fundusstack/platform-sdk/core";
import type {
  IApiError,
  IListOperations,
  IRequestSettings,
  ISortedListSelection,
} from "@fundusstack/platform-sdk/api";
import type { ICreateVirtualServerArgs } from "./ICreateVirtualServerArgs.ts";
import type { IVersionedVirtualServer } from "./IVersionedVirtualServer.ts";
import type { IVirtualServer } from "./IVirtualServer.ts";
import type { IVirtualServerChanges } from "./IVirtualServerChanges.ts";
import type { IVirtualServerCreation } from "./IVirtualServerCreation.ts";
import type { IVirtualServerFilter } from "./IVirtualServerFilter.ts";
import type { IVirtualServerWrite } from "./IVirtualServerWrite.ts";

/**
 * The tenant's virtual servers, `/v1/virtual-servers`: bundles of tools of
 * several servers under one MCP URL, read and changed with
 * `mcp-gateway.manage_servers`. `list` and `page` take
 * `{ filter?, sort?, pageSize? }`; sort fields `createdAt`, `name`.
 */
export interface IVirtualServersResource extends IListOperations<
  ISortedListSelection<IVirtualServerFilter>,
  IVirtualServer
> {
  /**
   * `POST /v1/virtual-servers`: creates a virtual server from tools of
   * approved servers; `409` `virtual_server_slug_taken`, `422`
   * `tool_not_selectable`.
   */
  readonly create: (
    creation: IVirtualServerCreation,
    options?: ICreateVirtualServerArgs,
  ) => Promise<IResult<IVersionedVirtualServer, IApiError>>;
  /** `GET /v1/virtual-servers/{id}`: one virtual server with its tools and `ETag`; `404` when it is missing or not readable. */
  readonly get: (
    id: string,
    options?: IRequestSettings,
  ) => Promise<IResult<IVersionedVirtualServer, IApiError>>;
  /**
   * `PATCH /v1/virtual-servers/{id}`: changes it with `If-Match`; `tools`
   * replaces the selection (`409` `exposed_name_taken`, `422`
   * `tool_not_selectable`).
   */
  readonly update: (
    id: string,
    changes: IVirtualServerChanges,
    options: IVirtualServerWrite,
  ) => Promise<IResult<IVersionedVirtualServer, IApiError>>;
  /** `DELETE /v1/virtual-servers/{id}`: deletes it with its selection, with `If-Match`; the servers and tools stay. */
  readonly delete: (id: string, options: IVirtualServerWrite) => Promise<IResult<void, IApiError>>;
}
