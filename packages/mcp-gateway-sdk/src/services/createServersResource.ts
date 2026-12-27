import { jsonApiAccept, listQuery, signalOption } from "@fundusstack/platform-sdk/api";
import { jsonApi } from "./jsonApi.ts";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { IServersResource } from "../interfaces/IServersResource.ts";
import { readVersionedServer } from "./readVersionedServer.ts";
import { toServer } from "./toServer.ts";
import { requireResourceId } from "./requireResourceId.ts";
import { sendWithoutContent } from "./sendWithoutContent.ts";
import { serverApplyRecommendedPermissionsOf } from "./serverApplyRecommendedPermissionsOf.ts";
import { serverCredentialsOf } from "./serverCredentialsOf.ts";
import { serverRecommendedPermissionsOf } from "./serverRecommendedPermissionsOf.ts";
import { serverToolsOf } from "./serverToolsOf.ts";
import { serverUpdateCredentialsOf } from "./serverUpdateCredentialsOf.ts";

/** The operation of the list, for errors. */
const LIST = "GET /v1/servers";

/** The headers of a write with a JSON:API document; the gateway refuses `application/json` (`415`). */
const JSON_API_WRITE = { ...jsonApiAccept, "content-type": "application/vnd.api+json" };

/**
 * `create` of the servers: `POST /v1/servers`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that registers a server.
 */
function serverCreateOf(api: IGatewayApi): IServersResource["create"] {
  return (registration, options) =>
    readVersionedServer(
      () =>
        api.POST("/api/mcp-gateway/v1/servers", {
          headers: {
            ...JSON_API_WRITE,
            ...(options?.idempotencyKey === undefined ? {} : { "Idempotency-Key": options.idempotencyKey }),
          },
          body: { data: { type: "servers", attributes: { ...registration } } },
          ...signalOption(options?.signal),
        }),
      "POST /v1/servers",
    );
}

/**
 * `get` of the servers: `GET /v1/servers/{id}`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that reads one server with its version.
 */
function serverGetOf(api: IGatewayApi): IServersResource["get"] {
  return async (id, options) => {
    const checkedId = requireResourceId(id, "a server");
    if (!checkedId.isOk) return checkedId;
    return readVersionedServer(
      () =>
        api.GET("/api/mcp-gateway/v1/servers/{id}", {
          params: { path: { id: checkedId.value } },
          headers: jsonApiAccept,
          ...signalOption(options?.signal),
        }),
      "GET /v1/servers/{id}",
    );
  };
}

/**
 * `update` of the servers: `PATCH /v1/servers/{id}`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that changes a server.
 */
function serverUpdateOf(api: IGatewayApi): IServersResource["update"] {
  return async (id, changes, options) => {
    const checkedId = requireResourceId(id, "a server");
    if (!checkedId.isOk) return checkedId;
    return readVersionedServer(
      () =>
        api.PATCH("/api/mcp-gateway/v1/servers/{id}", {
          params: {
            path: { id: checkedId.value },
            header: { "If-Match": options.ifMatch },
          },
          headers: JSON_API_WRITE,
          body: { data: { type: "servers", id, attributes: { ...changes } } },
          ...signalOption(options.signal),
        }),
      "PATCH /v1/servers/{id}",
    );
  };
}

/**
 * `delete` of the servers: `DELETE /v1/servers/{id}`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that removes a server.
 */
function serverDeleteOf(api: IGatewayApi): IServersResource["delete"] {
  return async (id, options) => {
    const checkedId = requireResourceId(id, "a server");
    if (!checkedId.isOk) return checkedId;
    return sendWithoutContent(
      api.DELETE("/api/mcp-gateway/v1/servers/{id}", {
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
 * The registered MCP servers of the caller's tenant (`/v1/servers`).
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The `servers` resource of the client.
 */
export function createServersResource(api: IGatewayApi): IServersResource {
  return {
    ...jsonApi.listOperations(async (input, after, signal) => {
      const query = listQuery(input, after);
      if (!query.isOk) return query;
      return jsonApi.readResourcePage(
        () =>
          api.GET("/api/mcp-gateway/v1/servers", {
            params: { query: query.value },
            headers: jsonApiAccept,
            ...signalOption(signal),
          }),
        LIST,
        (value) => toServer(value, LIST),
      );
    }),
    create: serverCreateOf(api),
    get: serverGetOf(api),
    update: serverUpdateOf(api),
    delete: serverDeleteOf(api),
    credentials: serverCredentialsOf(api),
    updateCredentials: serverUpdateCredentialsOf(api),
    tools: serverToolsOf(api),
    recommendedPermissions: serverRecommendedPermissionsOf(api),
    applyRecommendedPermissions: serverApplyRecommendedPermissionsOf(api),
  };
}
