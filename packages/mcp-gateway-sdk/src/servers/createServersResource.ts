import { jsonApiAccept, listQuery, signalOption } from "@funduslabs/api-client";
import { jsonApi } from "../http/jsonApi.ts";
import type { GatewayApi } from "../interfaces/GatewayApi.ts";
import type { components } from "../openapi/v1.ts";
import type { ServersResource } from "../interfaces/ServersResource.ts";
import { readVersionedServer } from "./readVersionedServer.ts";
import { readVersionedServerCredentials } from "./readVersionedServerCredentials.ts";
import { requireServerId } from "./requireServerId.ts";
import { toRecommendedPermission } from "./toRecommendedPermission.ts";
import { toServer } from "./toServer.ts";
import { toTool } from "./toTool.ts";

/** The body of `PATCH /v1/servers/{id}/credentials`. */
type ServerCredentialsUpdateDocument = components["schemas"]["ServerCredentialsUpdateDocument"];

/** The operation of the list, for errors. */
const LIST = "GET /v1/servers";

/** The headers of a write with a JSON:API document; the gateway refuses `application/json` (`415`). */
const JSON_API_WRITE = { ...jsonApiAccept, "content-type": "application/vnd.api+json" };

/** The registered MCP servers of the caller's tenant (`/v1/servers`). */
export function createServersResource(api: GatewayApi): ServersResource {
  return {
    ...jsonApi.listOperations((input, after, signal) =>
      jsonApi.readResourcePage(
        () =>
          api.GET("/v1/servers", {
            params: { query: listQuery(input, after) },
            headers: jsonApiAccept,
            ...signalOption(signal),
          }),
        LIST,
        (value) => toServer(value, LIST),
      ),
    ),
    register: (registration, options) =>
      readVersionedServer(
        () =>
          api.POST("/v1/servers", {
            headers: {
              ...JSON_API_WRITE,
              ...(options?.idempotencyKey === undefined ? {} : { "Idempotency-Key": options.idempotencyKey }),
            },
            body: { data: { type: "servers", attributes: { ...registration } } },
            ...signalOption(options?.signal),
          }),
        "POST /v1/servers",
      ),
    get: (id, options) =>
      readVersionedServer(
        () =>
          api.GET("/v1/servers/{id}", {
            params: { path: { id: requireServerId(id) } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        "GET /v1/servers/{id}",
      ),
    update: (id, changes, options) =>
      readVersionedServer(
        () =>
          api.PATCH("/v1/servers/{id}", {
            params: { path: { id: requireServerId(id) }, header: { "If-Match": options.ifMatch } },
            headers: JSON_API_WRITE,
            body: { data: { type: "servers", id, attributes: { ...changes } } },
            ...signalOption(options.signal),
          }),
        "PATCH /v1/servers/{id}",
      ),
    remove: async (id, options) => {
      const { error, response } = await jsonApi.answerOf(
        api.DELETE("/v1/servers/{id}", {
          params: { path: { id: requireServerId(id) }, header: { "If-Match": options.ifMatch } },
          ...signalOption(options.signal),
        }),
      );
      if (!response.ok) throw jsonApi.toError(response, error);
    },
    credentials: (id, options) =>
      readVersionedServerCredentials(
        () =>
          api.GET("/v1/servers/{id}/credentials", {
            params: { path: { id: requireServerId(id) } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        "GET /v1/servers/{id}/credentials",
      ),
    updateCredentials: (id, changes, options) =>
      readVersionedServerCredentials(
        () =>
          api.PATCH("/v1/servers/{id}/credentials", {
            params: { path: { id: requireServerId(id) }, header: { "If-Match": options.ifMatch } },
            headers: JSON_API_WRITE,
            // openapi-fetch drops the `null`-only alternative (removal) from the body type; the document's own type keeps it.
            body: {
              data: { type: "server-credentials", id, attributes: { ...changes } },
            } satisfies ServerCredentialsUpdateDocument as never,
            ...signalOption(options.signal),
          }),
        "PATCH /v1/servers/{id}/credentials",
      ),
    tools: (id) => {
      const operation = "GET /v1/servers/{id}/tools";
      const serverId = requireServerId(id);
      return jsonApi.listOperations((input, after, signal) =>
        jsonApi.readResourcePage(
          () =>
            api.GET("/v1/servers/{id}/tools", {
              params: { path: { id: serverId }, query: listQuery(input, after) },
              headers: jsonApiAccept,
              ...signalOption(signal),
            }),
          operation,
          toTool,
        ),
      );
    },
    recommendedPermissions: async (id, options) => {
      const operation = "GET /v1/servers/{id}/recommended-permissions";
      let etag: string | null = null;
      const items = await jsonApi.readDocument(
        async () => {
          const answer = await api.GET("/v1/servers/{id}/recommended-permissions", {
            params: { path: { id: requireServerId(id) } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          });
          etag = answer.response.headers.get("etag");
          return answer;
        },
        operation,
        (data) => {
          if (!Array.isArray(data)) throw jsonApi.malformedAnswer(operation);
          return data.map(toRecommendedPermission);
        },
      );
      if (etag === null || etag === "") throw jsonApi.malformedAnswer(operation);
      return { items, etag };
    },
    applyRecommendedPermissions: async (id, grants, options) => {
      const { error, response } = await jsonApi.answerOf(
        api.POST("/v1/servers/{id}/apply-recommended-permissions", {
          params: { path: { id: requireServerId(id) }, header: { "If-Match": options.ifMatch } },
          headers: {
            ...JSON_API_WRITE,
            ...(options.idempotencyKey === undefined ? {} : { "Idempotency-Key": options.idempotencyKey }),
          },
          body: {
            data: {
              type: "recommended-permission-applications",
              attributes: { grants: grants.map((grant) => ({ ...grant, grantees: [...grant.grantees] })) },
            },
          },
          ...signalOption(options.signal),
        }),
      );
      if (!response.ok) throw jsonApi.toError(response, error);
    },
  };
}
