import { jsonApiAccept, listQuery, signalOption } from "@fundusstack/api-client";
import { jsonApi } from "../http/jsonApi.ts";
import type { GatewayApi } from "../interfaces/GatewayApi.ts";
import type { VirtualServersResource } from "../interfaces/VirtualServersResource.ts";
import { readVersionedVirtualServer } from "./readVersionedVirtualServer.ts";
import { toVirtualServer } from "./toVirtualServer.ts";
import { requireResourceId } from "../http/requireResourceId.ts";

/** The operation of the list, for errors. */
const LIST = "GET /v1/virtual-servers";

/** The headers of a write with a JSON:API document; the gateway refuses `application/json` (`415`). */
const JSON_API_WRITE = { ...jsonApiAccept, "content-type": "application/vnd.api+json" };

/** The virtual servers of the caller's tenant (`/v1/virtual-servers`). */
export function createVirtualServersResource(api: GatewayApi): VirtualServersResource {
  return {
    ...jsonApi.listOperations((input, after, signal) =>
      jsonApi.readResourcePage(
        () =>
          api.GET("/api/mcp-gateway/v1/virtual-servers", {
            params: { query: listQuery(input, after) },
            headers: jsonApiAccept,
            ...signalOption(signal),
          }),
        LIST,
        (value) => toVirtualServer(value, LIST),
      ),
    ),
    create: (creation, options) =>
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
      ),
    get: (id, options) =>
      readVersionedVirtualServer(
        () =>
          api.GET("/api/mcp-gateway/v1/virtual-servers/{id}", {
            params: { path: { id: requireResourceId(id, "a virtual server") } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        "GET /v1/virtual-servers/{id}",
      ),
    update: (id, changes, options) =>
      readVersionedVirtualServer(
        () =>
          api.PATCH("/api/mcp-gateway/v1/virtual-servers/{id}", {
            params: {
              path: { id: requireResourceId(id, "a virtual server") },
              header: { "If-Match": options.ifMatch },
            },
            headers: JSON_API_WRITE,
            body: { data: { type: "virtual-servers", id, attributes: { ...changes } } },
            ...signalOption(options.signal),
          }),
        "PATCH /v1/virtual-servers/{id}",
      ),
    delete: async (id, options) => {
      const { error, response } = await jsonApi.answerOf(
        api.DELETE("/api/mcp-gateway/v1/virtual-servers/{id}", {
          params: {
            path: { id: requireResourceId(id, "a virtual server") },
            header: { "If-Match": options.ifMatch },
          },
          ...signalOption(options.signal),
        }),
      );
      if (!response.ok) throw jsonApi.toError(response, error);
    },
  };
}
