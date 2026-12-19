import type { IResult } from "@fundusstack/core";
import type { ApiError, ListOperations, RequestOptions, SortedListInput } from "@fundusstack/api-client";
import type { ICatalogFilter } from "./ICatalogFilter.ts";
import type { ICatalogVirtualServer } from "./ICatalogVirtualServer.ts";
import type { IClientSetup } from "./IClientSetup.ts";

/**
 * The catalog of the caller's tenant, `/v1/catalog`: the virtual servers
 * with the tools of approved servers and, per tool, whether the caller can
 * use it now. Read with `mcp-gateway.use`. `list` and `page` take
 * `{ filter?, sort?, pageSize? }`; sort fields `name`, `slug`.
 */
export interface ICatalogResource extends ListOperations<
  SortedListInput<ICatalogFilter>,
  ICatalogVirtualServer
> {
  /** `GET /v1/catalog/virtual-servers/{id}`: one virtual server of the catalog; `404` when it is missing or offers no tool. */
  readonly get: (id: string, options?: RequestOptions) => Promise<IResult<ICatalogVirtualServer, ApiError>>;
  /** `GET /v1/catalog/virtual-servers/{id}/client-setup`: the MCP URL and the configuration of Claude, Cursor, VS Code and other clients; no secret. */
  readonly clientSetup: (id: string, options?: RequestOptions) => Promise<IResult<IClientSetup, ApiError>>;
}
