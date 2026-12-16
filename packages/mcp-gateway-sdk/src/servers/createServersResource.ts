import { jsonApiAccept, listQuery, signalOption } from "@fundusstack/api-client";
import { collect } from "../http/collect.ts";
import { jsonApi } from "../http/jsonApi.ts";
import type { GatewayApi } from "../interfaces/GatewayApi.ts";
import type { components } from "../openapi/v1.ts";
import type { ServersResource } from "../interfaces/ServersResource.ts";
import { readVersionedServer } from "./readVersionedServer.ts";
import { readVersionedServerCredentials } from "./readVersionedServerCredentials.ts";
import { toRecommendedPermission } from "./toRecommendedPermission.ts";
import { toServer } from "./toServer.ts";
import { toTool } from "./toTool.ts";
import { requireResourceId } from "../http/requireResourceId.ts";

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
          api.GET("/api/mcp-gateway/v1/servers", {
            params: { query: listQuery(input, after) },
            headers: jsonApiAccept,
            ...signalOption(signal),
          }),
        LIST,
        (value) => toServer(value, LIST),
      ),
    ),
    create: (registration, options) =>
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
      ),
    get: (id, options) =>
      readVersionedServer(
        () =>
          api.GET("/api/mcp-gateway/v1/servers/{id}", {
            params: { path: { id: requireResourceId(id, "a server") } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        "GET /v1/servers/{id}",
      ),
    update: (id, changes, options) =>
      readVersionedServer(
        () =>
          api.PATCH("/api/mcp-gateway/v1/servers/{id}", {
            params: {
              path: { id: requireResourceId(id, "a server") },
              header: { "If-Match": options.ifMatch },
            },
            headers: JSON_API_WRITE,
            body: { data: { type: "servers", id, attributes: { ...changes } } },
            ...signalOption(options.signal),
          }),
        "PATCH /v1/servers/{id}",
      ),
    delete: async (id, options) => {
      const { error, response } = await jsonApi.answerOf(
        api.DELETE("/api/mcp-gateway/v1/servers/{id}", {
          params: {
            path: { id: requireResourceId(id, "a server") },
            header: { "If-Match": options.ifMatch },
          },
          ...signalOption(options.signal),
        }),
      );
      if (!response.ok) throw jsonApi.toError(response, error);
    },
    credentials: (id, options) =>
      readVersionedServerCredentials(
        () =>
          api.GET("/api/mcp-gateway/v1/servers/{id}/credentials", {
            params: { path: { id: requireResourceId(id, "a server") } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        "GET /v1/servers/{id}/credentials",
      ),
    updateCredentials: (id, changes, options) =>
      readVersionedServerCredentials(
        () =>
          api.PATCH("/api/mcp-gateway/v1/servers/{id}/credentials", {
            params: {
              path: { id: requireResourceId(id, "a server") },
              header: { "If-Match": options.ifMatch },
            },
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
      const serverId = requireResourceId(id, "a server");
      return jsonApi.listOperations((input, after, signal) =>
        jsonApi.readResourcePage(
          () =>
            api.GET("/api/mcp-gateway/v1/servers/{id}/tools", {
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
      const serverId = requireResourceId(id, "a server");
      // Every page carries the `ETag` of all recommendations; they must not change while the pages are read.
      const etags = new Set<string | null>();
      const items = await collect(
        jsonApi.readPages((after) =>
          jsonApi.readResourcePage(
            async () => {
              const answer = await api.GET("/api/mcp-gateway/v1/servers/{id}/recommended-permissions", {
                params: {
                  path: { id: serverId },
                  query: { "page[size]": 200, ...(after === undefined ? {} : { "page[after]": after }) },
                },
                headers: jsonApiAccept,
                ...signalOption(options?.signal),
              });
              etags.add(answer.response.headers.get("etag"));
              return answer;
            },
            operation,
            toRecommendedPermission,
          ),
        ),
      );
      const [etag] = etags;
      if (etags.size !== 1 || etag === null || etag === undefined || etag === "") {
        throw jsonApi.malformedAnswer(operation);
      }
      return { items, etag };
    },
    applyRecommendedPermissions: (id, grants, options) =>
      readVersionedServer(
        () =>
          api.POST("/api/mcp-gateway/v1/servers/{id}/apply-recommended-permissions", {
            params: {
              path: { id: requireResourceId(id, "a server") },
              header: { "If-Match": options.ifMatch },
            },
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
        "POST /v1/servers/{id}/apply-recommended-permissions",
      ),
  };
}
