import { type ApiError, jsonApiAccept, listQuery, signalOption } from "@fundusstack/api-client";
import type { IResult } from "@fundusstack/core";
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

/**
 * The catalog of the caller's tenant (`/v1/catalog`); `origin` is the tenant
 * origin, for `mcpUrl`, or why the client has none, which every read returns.
 */
export function createCatalogResource(api: GatewayApi, origin: IResult<string, ApiError>): CatalogResource {
  return {
    ...jsonApi.listOperations(async (input, after, signal) => {
      if (!origin.isOk) return origin;
      const query = listQuery(input, after);
      if (!query.isOk) return query;
      return jsonApi.readResourcePage(
        () =>
          api.GET("/api/mcp-gateway/v1/catalog/virtual-servers", {
            params: { query: query.value },
            headers: jsonApiAccept,
            ...signalOption(signal),
          }),
        LIST,
        (value) => toCatalogVirtualServer(value, LIST, origin.value),
      );
    }),
    get: async (id, options) => {
      if (!origin.isOk) return origin;
      const checkedId = requireResourceId(id, "a virtual server");
      if (!checkedId.isOk) return checkedId;
      return jsonApi.readDocument(
        () =>
          api.GET("/api/mcp-gateway/v1/catalog/virtual-servers/{id}", {
            params: { path: { id: checkedId.value } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        GET,
        (value) => toCatalogVirtualServer(value, GET, origin.value),
      );
    },
    clientSetup: async (id, options) => {
      if (!origin.isOk) return origin;
      const checkedId = requireResourceId(id, "a virtual server");
      if (!checkedId.isOk) return checkedId;
      return jsonApi.readDocument(
        () =>
          api.GET("/api/mcp-gateway/v1/catalog/virtual-servers/{id}/client-setup", {
            params: { path: { id: checkedId.value } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        CLIENT_SETUP,
        (value) => toClientSetup(value, CLIENT_SETUP, origin.value),
      );
    },
  };
}
