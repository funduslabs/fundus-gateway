import { jsonApiAccept, listQuery, signalOption } from "@fundusstack/api-client";
import { jsonApi } from "../http/jsonApi.ts";
import type { ConnectionsResource } from "../interfaces/ConnectionsResource.ts";
import type { GatewayApi } from "../interfaces/GatewayApi.ts";
import { toConnection } from "./toConnection.ts";
import { readVersionedConnection } from "./readVersionedConnection.ts";
import { toConnectionAuthorization } from "./toConnectionAuthorization.ts";
import { requireResourceId } from "../http/requireResourceId.ts";

/** The operation of the list, for errors. */
const LIST = "GET /v1/connections";

/** Headers of a request with a JSON:API document. */
const JSON_API_WRITE = { ...jsonApiAccept, "content-type": "application/vnd.api+json" };

/** The caller's connections to target systems (`/v1/connections`, `/v1/connection-authorizations`). */
export function createConnectionsResource(api: GatewayApi): ConnectionsResource {
  return {
    ...jsonApi.listOperations((input, after, signal) =>
      jsonApi.readResourcePage(
        () =>
          api.GET("/api/mcp-gateway/v1/connections", {
            params: { query: listQuery(input, after) },
            headers: jsonApiAccept,
            ...signalOption(signal),
          }),
        LIST,
        (value) => toConnection(value, LIST),
      ),
    ),
    create: (serverId, options) =>
      jsonApi.readDocument(
        () =>
          api.POST("/api/mcp-gateway/v1/connection-authorizations", {
            headers: {
              ...JSON_API_WRITE,
              ...(options?.idempotencyKey === undefined ? {} : { "Idempotency-Key": options.idempotencyKey }),
            },
            body: { data: { type: "connection-authorizations", attributes: { serverId } } },
            ...signalOption(options?.signal),
          }),
        "POST /v1/connection-authorizations",
        toConnectionAuthorization,
      ),
    get: (id, options) =>
      readVersionedConnection(
        () =>
          api.GET("/api/mcp-gateway/v1/connections/{id}", {
            params: { path: { id: requireResourceId(id, "a connection") } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        "GET /v1/connections/{id}",
      ),
    delete: async (id, options) => {
      const { error, response } = await jsonApi.answerOf(
        api.DELETE("/api/mcp-gateway/v1/connections/{id}", {
          params: {
            path: { id: requireResourceId(id, "a connection") },
            header: { "If-Match": options.ifMatch },
          },
          ...signalOption(options.signal),
        }),
      );
      if (!response.ok) throw jsonApi.toError(response, error);
    },
  };
}
