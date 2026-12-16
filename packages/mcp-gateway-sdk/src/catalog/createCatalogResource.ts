import { jsonApiAccept, listQuery, signalOption } from "@fundusstack/api-client";
import { jsonApi } from "../http/jsonApi.ts";
import type { CatalogResource } from "../interfaces/CatalogResource.ts";
import type { GatewayApi } from "../interfaces/GatewayApi.ts";
import { toCatalogVirtualServer } from "./toCatalogVirtualServer.ts";
import { toClientSetup } from "./toClientSetup.ts";
import { requireResourceId } from "../http/requireResourceId.ts";

/** The operation of the list, for errors. */
const LIST = "GET /v1/catalog/virtual-servers";

/** The operation of one virtual server, for errors. */
const GET = "GET /v1/catalog/virtual-servers/{id}";

/** The operation of a virtual server's client setup, for errors. */
const CLIENT_SETUP = "GET /v1/catalog/virtual-servers/{id}/client-setup";

/** The catalog of the caller's tenant (`/v1/catalog`); `origin` is the tenant origin, for `mcpUrl`. */
export function createCatalogResource(api: GatewayApi, origin: string): CatalogResource {
  return {
    ...jsonApi.listOperations((input, after, signal) =>
      jsonApi.readResourcePage(
        () =>
          api.GET("/api/mcp-gateway/v1/catalog/virtual-servers", {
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
          api.GET("/api/mcp-gateway/v1/catalog/virtual-servers/{id}", {
            params: { path: { id: requireResourceId(id, "a virtual server") } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        GET,
        (value) => toCatalogVirtualServer(value, GET, origin),
      ),
    clientSetup: (id, options) =>
      jsonApi.readDocument(
        () =>
          api.GET("/api/mcp-gateway/v1/catalog/virtual-servers/{id}/client-setup", {
            params: { path: { id: requireResourceId(id, "a virtual server") } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        CLIENT_SETUP,
        (value) => toClientSetup(value, CLIENT_SETUP, origin),
      ),
  };
}
