import { jsonApiAccept, listQuery, signalOption } from "@fundusstack/platform-sdk/api";
import { jsonApi } from "./jsonApi.ts";
import type { IConnectionsResource } from "../interfaces/IConnectionsResource.ts";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import { toConnection } from "./toConnection.ts";
import { readVersionedConnection } from "./readVersionedConnection.ts";
import { toConnectionAuthorization } from "./toConnectionAuthorization.ts";
import { requireResourceId } from "./requireResourceId.ts";
import { sendWithoutContent } from "./sendWithoutContent.ts";

/** The operation of the list, for errors. */
const LIST = "GET /v1/connections";

/** Headers of a request with a JSON:API document. */
const JSON_API_WRITE = { ...jsonApiAccept, "content-type": "application/vnd.api+json" };

/**
 * `create` of the connections: `POST /v1/connection-authorizations`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that starts the authorization of a connection.
 */
function connectionCreateOf(api: IGatewayApi): IConnectionsResource["create"] {
  return (serverId, options) =>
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
    );
}

/**
 * `get` of the connections: `GET /v1/connections/{id}`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that reads one connection with its version.
 */
function connectionGetOf(api: IGatewayApi): IConnectionsResource["get"] {
  return async (id, options) => {
    const checkedId = requireResourceId(id, "a connection");
    if (!checkedId.isOk) return checkedId;
    return readVersionedConnection(
      () =>
        api.GET("/api/mcp-gateway/v1/connections/{id}", {
          params: { path: { id: checkedId.value } },
          headers: jsonApiAccept,
          ...signalOption(options?.signal),
        }),
      "GET /v1/connections/{id}",
    );
  };
}

/**
 * `delete` of the connections: `DELETE /v1/connections/{id}`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that deletes one connection.
 */
function connectionDeleteOf(api: IGatewayApi): IConnectionsResource["delete"] {
  return async (id, options) => {
    const checkedId = requireResourceId(id, "a connection");
    if (!checkedId.isOk) return checkedId;
    return sendWithoutContent(
      api.DELETE("/api/mcp-gateway/v1/connections/{id}", {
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
 * The caller's connections to target systems (`/v1/connections`, `/v1/connection-authorizations`).
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The `connections` resource of the client.
 */
export function createConnectionsResource(api: IGatewayApi): IConnectionsResource {
  return {
    ...jsonApi.listOperations(async (input, after, signal) => {
      const query = listQuery(input, after);
      if (!query.isOk) return query;
      return jsonApi.readResourcePage(
        () =>
          api.GET("/api/mcp-gateway/v1/connections", {
            params: { query: query.value },
            headers: jsonApiAccept,
            ...signalOption(signal),
          }),
        LIST,
        (value) => toConnection(value, LIST),
      );
    }),
    create: connectionCreateOf(api),
    get: connectionGetOf(api),
    delete: connectionDeleteOf(api),
  };
}
