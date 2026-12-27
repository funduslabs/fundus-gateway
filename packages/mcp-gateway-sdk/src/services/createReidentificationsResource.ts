import { jsonApiAccept, listQuery, signalOption } from "@fundusstack/platform-sdk/api";
import { ok } from "@fundusstack/platform-sdk/core";
import { jsonApi } from "./jsonApi.ts";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { IReidentificationsResource } from "../interfaces/IReidentificationsResource.ts";
import { toReidentification } from "./toReidentification.ts";
import { toRevealedIdentity } from "./toRevealedIdentity.ts";
import { requireResourceId } from "./requireResourceId.ts";

/** The operation of the list, for errors. */
const LIST = "GET /v1/reidentifications";

/** The headers of a command with a JSON:API document; the gateway refuses `application/json` (`415`). */
const JSON_API_WRITE = { ...jsonApiAccept, "content-type": "application/vnd.api+json" };

/**
 * `create` of the re-identifications: `POST /v1/reidentifications`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that requests a re-identification.
 */
function reidentificationCreateOf(api: IGatewayApi): IReidentificationsResource["create"] {
  return (request, options) => {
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
  };
}

/**
 * `get` of the re-identifications: `GET /v1/reidentifications/{id}`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that reads one re-identification.
 */
function reidentificationGetOf(api: IGatewayApi): IReidentificationsResource["get"] {
  return async (id, options) => {
    const operation = "GET /v1/reidentifications/{id}";
    const checkedId = requireResourceId(id, "a re-identification");
    if (!checkedId.isOk) return checkedId;
    return jsonApi.readDocument(
      () =>
        api.GET("/api/mcp-gateway/v1/reidentifications/{id}", {
          params: { path: { id: checkedId.value } },
          headers: jsonApiAccept,
          ...signalOption(options?.signal),
        }),
      operation,
      (value) => toReidentification(value, operation),
    );
  };
}

/**
 * `approve` of the re-identifications: `POST /v1/reidentifications/{id}/approve`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that approves a re-identification.
 */
function reidentificationApproveOf(api: IGatewayApi): IReidentificationsResource["approve"] {
  return async (id, options) => {
    const operation = "POST /v1/reidentifications/{id}/approve";
    const checkedId = requireResourceId(id, "a re-identification");
    if (!checkedId.isOk) return checkedId;
    return jsonApi.readDocument(
      () =>
        api.POST("/api/mcp-gateway/v1/reidentifications/{id}/approve", {
          params: { path: { id: checkedId.value } },
          headers: JSON_API_WRITE,
          body: { meta: { reason: options.reason } },
          ...signalOption(options.signal),
        }),
      operation,
      (value) => toReidentification(value, operation),
    );
  };
}

/**
 * `reject` of the re-identifications: `POST /v1/reidentifications/{id}/reject`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that rejects a re-identification.
 */
function reidentificationRejectOf(api: IGatewayApi): IReidentificationsResource["reject"] {
  return async (id, options) => {
    const operation = "POST /v1/reidentifications/{id}/reject";
    const checkedId = requireResourceId(id, "a re-identification");
    if (!checkedId.isOk) return checkedId;
    return jsonApi.readDocument(
      () =>
        api.POST("/api/mcp-gateway/v1/reidentifications/{id}/reject", {
          params: { path: { id: checkedId.value } },
          headers: JSON_API_WRITE,
          body: { meta: { reason: options.reason } },
          ...signalOption(options.signal),
        }),
      operation,
      (value) => toReidentification(value, operation),
    );
  };
}

/**
 * `reveal` of the re-identifications: `POST /v1/reidentifications/{id}/reveal`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that reveals the identity of an approved re-identification.
 */
function reidentificationRevealOf(api: IGatewayApi): IReidentificationsResource["reveal"] {
  return async (id, options) => {
    const operation = "POST /v1/reidentifications/{id}/reveal";
    const checkedId = requireResourceId(id, "a re-identification");
    if (!checkedId.isOk) return checkedId;
    let meta: unknown;
    const reidentification = await jsonApi.readDocument(
      async () => {
        const answer = await api.POST("/api/mcp-gateway/v1/reidentifications/{id}/reveal", {
          params: { path: { id: checkedId.value } },
          headers: jsonApiAccept,
          ...signalOption(options?.signal),
        });
        meta = answer.data?.meta;
        return answer;
      },
      operation,
      (value) => toReidentification(value, operation),
    );
    if (!reidentification.isOk) return reidentification;
    const identity = toRevealedIdentity(meta, operation);
    if (!identity.isOk) return identity;
    return ok({ reidentification: reidentification.value, identity: identity.value });
  };
}

/**
 * The re-identifications of the caller's tenant (`/v1/reidentifications`).
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The `reidentifications` resource of the client.
 */
export function createReidentificationsResource(api: IGatewayApi): IReidentificationsResource {
  return {
    ...jsonApi.listOperations(async (input, after, signal) => {
      const query = listQuery(input, after);
      if (!query.isOk) return query;
      return jsonApi.readResourcePage(
        () =>
          api.GET("/api/mcp-gateway/v1/reidentifications", {
            params: { query: query.value },
            headers: jsonApiAccept,
            ...signalOption(signal),
          }),
        LIST,
        (value) => toReidentification(value, LIST),
      );
    }),
    create: reidentificationCreateOf(api),
    get: reidentificationGetOf(api),
    approve: reidentificationApproveOf(api),
    reject: reidentificationRejectOf(api),
    reveal: reidentificationRevealOf(api),
  };
}
