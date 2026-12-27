import type { IResult } from "@fundusstack/platform-sdk/core";
import type {
  IApiError,
  IListOperations,
  IRequestSettings,
  ISortedListSelection,
} from "@fundusstack/platform-sdk/api";
import type { ICatalogFilter } from "./ICatalogFilter.ts";
import type { ICatalogVirtualServer } from "./ICatalogVirtualServer.ts";
import type { IClientSetup } from "./IClientSetup.ts";

/**
 * The catalog of the caller's tenant, `/v1/catalog`: the virtual servers
 * with the tools of approved servers and, per tool, whether the caller can
 * use it now. Read with `mcp-gateway.use`. `list` and `page` take
 * `{ filter?, sort?, pageSize? }`; sort fields `name`, `slug`.
 */
export interface ICatalogResource extends IListOperations<
  ISortedListSelection<ICatalogFilter>,
  ICatalogVirtualServer
> {
  /** `GET /v1/catalog/virtual-servers/{id}`: one virtual server of the catalog; `404` when it is missing or offers no tool. */
  readonly get: (
    id: string,
    options?: IRequestSettings,
  ) => Promise<IResult<ICatalogVirtualServer, IApiError>>;
  /** `GET /v1/catalog/virtual-servers/{id}/client-setup`: the MCP URL and the configuration of Claude, Cursor, VS Code and other clients; no secret. */
  readonly clientSetup: (id: string, options?: IRequestSettings) => Promise<IResult<IClientSetup, IApiError>>;
}
