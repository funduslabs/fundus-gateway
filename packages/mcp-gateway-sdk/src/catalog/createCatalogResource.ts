import { jsonApiAccept, listQuery, signalOption } from "@funduslabs/api-client";
import { jsonApi } from "../http/jsonApi.ts";
import type { CatalogResource } from "../interfaces/CatalogResource.ts";
import type { GatewayApi } from "../interfaces/GatewayApi.ts";
import { requireVirtualServerId } from "../virtualServers/requireVirtualServerId.ts";
import { toCatalogVirtualServer } from "./toCatalogVirtualServer.ts";

/** The operation of the list, for errors. */
const LIST = "GET /v1/catalog/virtual-servers";

/** The operation of one virtual server, for errors. */
const GET = "GET /v1/catalog/virtual-servers/{id}";

/** The catalog of the caller's tenant (`/v1/catalog`); `origin` is the tenant origin, for `mcpUrl`. */
export function createCatalogResource(api: GatewayApi, origin: string): CatalogResource {
  return {
    ...jsonApi.listOperations((input, after, signal) =>
      jsonApi.readResourcePage(
        () =>
          api.GET("/v1/catalog/virtual-servers", {
            params: { query: listQuery(input, after) },
            headers: jsonApiAccept,
            ...signalOption(signal),
          }),
        LIST,
        (value) => toCatalogVirtualServer(value, LIST, origin),
      ),
    ),
    get: (id, options) =>
      jsonApi.readDocument(
        () =>
          api.GET("/v1/catalog/virtual-servers/{id}", {
            params: { path: { id: requireVirtualServerId(id) } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        GET,
        (value) => toCatalogVirtualServer(value, GET, origin),
      ),
  };
}
