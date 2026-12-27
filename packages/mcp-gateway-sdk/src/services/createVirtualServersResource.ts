import { jsonApiAccept, listQuery, signalOption } from "@fundusstack/platform-sdk/api";
import { jsonApi } from "./jsonApi.ts";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { IVirtualServersResource } from "../interfaces/IVirtualServersResource.ts";
import { readVersionedVirtualServer } from "./readVersionedVirtualServer.ts";
import { toVirtualServer } from "./toVirtualServer.ts";
import { requireResourceId } from "./requireResourceId.ts";
import { sendWithoutContent } from "./sendWithoutContent.ts";

/** The operation of the list, for errors. */
const LIST = "GET /v1/virtual-servers";

/** The headers of a write with a JSON:API document; the gateway refuses `application/json` (`415`). */
const JSON_API_WRITE = { ...jsonApiAccept, "content-type": "application/vnd.api+json" };

/**
 * `create` of the virtual servers: `POST /v1/virtual-servers`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that creates a virtual server.
 */
function virtualServerCreateOf(api: IGatewayApi): IVirtualServersResource["create"] {
  return (creation, options) =>
    readVersionedVirtualServer(
      () =>
        api.POST("/api/mcp-gateway/v1/virtual-servers", {
          headers: {
            ...JSON_API_WRITE,
            ...(options?.idempotencyKey === undefined ? {} : { "Idempotency-Key": options.idempotencyKey }),
          },
          body: { data: { type: "virtual-servers", attributes: { ...creation } } },
          ...signalOption(options?.signal),
        }),
      "POST /v1/virtual-servers",
    );
}

/**
 * `get` of the virtual servers: `GET /v1/virtual-servers/{id}`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that reads one virtual server with its version.
 */
function virtualServerGetOf(api: IGatewayApi): IVirtualServersResource["get"] {
  return async (id, options) => {
    const checkedId = requireResourceId(id, "a virtual server");
    if (!checkedId.isOk) return checkedId;
    return readVersionedVirtualServer(
      () =>
        api.GET("/api/mcp-gateway/v1/virtual-servers/{id}", {
          params: { path: { id: checkedId.value } },
          headers: jsonApiAccept,
          ...signalOption(options?.signal),
        }),
      "GET /v1/virtual-servers/{id}",
    );
  };
}

/**
 * `update` of the virtual servers: `PATCH /v1/virtual-servers/{id}`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that changes a virtual server.
 */
function virtualServerUpdateOf(api: IGatewayApi): IVirtualServersResource["update"] {
  return async (id, changes, options) => {
    const checkedId = requireResourceId(id, "a virtual server");
    if (!checkedId.isOk) return checkedId;
    return readVersionedVirtualServer(
      () =>
        api.PATCH("/api/mcp-gateway/v1/virtual-servers/{id}", {
          params: {
            path: { id: checkedId.value },
            header: { "If-Match": options.ifMatch },
          },
          headers: JSON_API_WRITE,
          body: { data: { type: "virtual-servers", id, attributes: { ...changes } } },
          ...signalOption(options.signal),
        }),
      "PATCH /v1/virtual-servers/{id}",
    );
  };
}

/**
 * `delete` of the virtual servers: `DELETE /v1/virtual-servers/{id}`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that deletes a virtual server.
 */
function virtualServerDeleteOf(api: IGatewayApi): IVirtualServersResource["delete"] {
  return async (id, options) => {
    const checkedId = requireResourceId(id, "a virtual server");
    if (!checkedId.isOk) return checkedId;
    return sendWithoutContent(
      api.DELETE("/api/mcp-gateway/v1/virtual-servers/{id}", {
        params: {
          path: { id: checkedId.value },
          header: { "If-Match": options.ifMatch },
        },
        ...signalOption(options.signal),
      }),
    );
  };
}

/**
 * The virtual servers of the caller's tenant (`/v1/virtual-servers`).
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The `virtualServers` resource of the client.
 */
export function createVirtualServersResource(api: IGatewayApi): IVirtualServersResource {
  return {
    ...jsonApi.listOperations(async (input, after, signal) => {
      const query = listQuery(input, after);
      if (!query.isOk) return query;
      return jsonApi.readResourcePage(
        () =>
          api.GET("/api/mcp-gateway/v1/virtual-servers", {
            params: { query: query.value },
            headers: jsonApiAccept,
            ...signalOption(signal),
          }),
        LIST,
        (value) => toVirtualServer(value, LIST),
      );
    }),
    create: virtualServerCreateOf(api),
    get: virtualServerGetOf(api),
    update: virtualServerUpdateOf(api),
    delete: virtualServerDeleteOf(api),
  };
}
