import { jsonApiAccept, listQuery, signalOption } from "@fundusstack/api-client";
import { jsonApi } from "../http/jsonApi.ts";
import type { GatewayApi } from "../interfaces/GatewayApi.ts";
import type { ReidentificationsResource } from "../interfaces/ReidentificationsResource.ts";
import { toReidentification } from "./toReidentification.ts";
import { toRevealedIdentity } from "./toRevealedIdentity.ts";
import { requireResourceId } from "../http/requireResourceId.ts";

/** The operation of the list, for errors. */
const LIST = "GET /v1/reidentifications";

/** The headers of a command with a JSON:API document; the gateway refuses `application/json` (`415`). */
const JSON_API_WRITE = { ...jsonApiAccept, "content-type": "application/vnd.api+json" };

/** The re-identifications of the caller's tenant (`/v1/reidentifications`). */
export function createReidentificationsResource(api: GatewayApi): ReidentificationsResource {
  return {
    ...jsonApi.listOperations((input, after, signal) =>
      jsonApi.readResourcePage(
        () =>
          api.GET("/api/mcp-gateway/v1/reidentifications", {
            params: { query: listQuery(input, after) },
            headers: jsonApiAccept,
            ...signalOption(signal),
          }),
        LIST,
        (value) => toReidentification(value, LIST),
      ),
    ),
    create: (request, options) => {
      const operation = "POST /v1/reidentifications";
      return jsonApi.readDocument(
        () =>
          api.POST("/api/mcp-gateway/v1/reidentifications", {
            headers: {
              ...JSON_API_WRITE,
              ...(options?.idempotencyKey === undefined ? {} : { "Idempotency-Key": options.idempotencyKey }),
            },
            body: {
              data: {
                type: "reidentifications",
                attributes: { reason: request.reason },
                relationships: {
                  auditRecords: {
                    data: request.auditRecordIds.map((id) => ({ type: "audit-records" as const, id })),
                  },
                },
              },
            },
            ...signalOption(options?.signal),
          }),
        operation,
        (value) => toReidentification(value, operation),
      );
    },
    get: (id, options) => {
      const operation = "GET /v1/reidentifications/{id}";
      return jsonApi.readDocument(
        () =>
          api.GET("/api/mcp-gateway/v1/reidentifications/{id}", {
            params: { path: { id: requireResourceId(id, "a re-identification") } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        operation,
        (value) => toReidentification(value, operation),
      );
    },
    approve: (id, options) => {
      const operation = "POST /v1/reidentifications/{id}/approve";
      return jsonApi.readDocument(
        () =>
          api.POST("/api/mcp-gateway/v1/reidentifications/{id}/approve", {
            params: { path: { id: requireResourceId(id, "a re-identification") } },
            headers: JSON_API_WRITE,
            body: { meta: { reason: options.reason } },
            ...signalOption(options.signal),
          }),
        operation,
        (value) => toReidentification(value, operation),
      );
    },
    reject: (id, options) => {
      const operation = "POST /v1/reidentifications/{id}/reject";
      return jsonApi.readDocument(
        () =>
          api.POST("/api/mcp-gateway/v1/reidentifications/{id}/reject", {
            params: { path: { id: requireResourceId(id, "a re-identification") } },
            headers: JSON_API_WRITE,
            body: { meta: { reason: options.reason } },
            ...signalOption(options.signal),
          }),
        operation,
        (value) => toReidentification(value, operation),
      );
    },
    reveal: async (id, options) => {
      const operation = "POST /v1/reidentifications/{id}/reveal";
      let meta: unknown;
      const reidentification = await jsonApi.readDocument(
        async () => {
          const answer = await api.POST("/api/mcp-gateway/v1/reidentifications/{id}/reveal", {
            params: { path: { id: requireResourceId(id, "a re-identification") } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          });
          meta = (answer.data as { meta?: unknown } | undefined)?.meta;
          return answer;
        },
        operation,
        (value) => toReidentification(value, operation),
      );
      return { reidentification, identity: toRevealedIdentity(meta, operation) };
    },
  };
}
