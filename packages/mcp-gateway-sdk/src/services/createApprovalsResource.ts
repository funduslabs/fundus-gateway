import { jsonApiAccept, listQuery, signalOption } from "@fundusstack/api-client";
import { jsonApi } from "./jsonApi.ts";
import type { IApprovalsResource } from "../interfaces/IApprovalsResource.ts";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import { toApproval } from "./toApproval.ts";
import { requireResourceId } from "./requireResourceId.ts";

/** The operation of the list, for errors. */
const LIST = "GET /v1/approvals";

/** The headers of a command with a JSON:API document; the gateway refuses `application/json` (`415`). */
const JSON_API_WRITE = { ...jsonApiAccept, "content-type": "application/vnd.api+json" };

/**
 * The approval requests of the caller's tenant (`/v1/approvals`).
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The `approvals` resource of the client.
 */
export function createApprovalsResource(api: IGatewayApi): IApprovalsResource {
  return {
    ...jsonApi.listOperations(async (input, after, signal) => {
      const query = listQuery(input, after);
      if (!query.isOk) return query;
      return jsonApi.readResourcePage(
        () =>
          api.GET("/api/mcp-gateway/v1/approvals", {
            params: { query: query.value },
            headers: jsonApiAccept,
            ...signalOption(signal),
          }),
        LIST,
        (value) => toApproval(value, LIST),
      );
    }),
    get: async (id, options) => {
      const operation = "GET /v1/approvals/{id}";
      const checkedId = requireResourceId(id, "an approval");
      if (!checkedId.isOk) return checkedId;
      return jsonApi.readDocument(
        () =>
          api.GET("/api/mcp-gateway/v1/approvals/{id}", {
            params: { path: { id: checkedId.value } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        operation,
        (value) => toApproval(value, operation),
      );
    },
    approve: async (id, options) => {
      const operation = "POST /v1/approvals/{id}/approve";
      const checkedId = requireResourceId(id, "an approval");
      if (!checkedId.isOk) return checkedId;
      return jsonApi.readDocument(
        () =>
          api.POST("/api/mcp-gateway/v1/approvals/{id}/approve", {
            params: { path: { id: checkedId.value } },
            headers: JSON_API_WRITE,
            body: { meta: options?.reason === undefined ? {} : { reason: options.reason } },
            ...signalOption(options?.signal),
          }),
        operation,
        (value) => toApproval(value, operation),
      );
    },
    reject: async (id, options) => {
      const operation = "POST /v1/approvals/{id}/reject";
      const checkedId = requireResourceId(id, "an approval");
      if (!checkedId.isOk) return checkedId;
      return jsonApi.readDocument(
        () =>
          api.POST("/api/mcp-gateway/v1/approvals/{id}/reject", {
            params: { path: { id: checkedId.value } },
            headers: JSON_API_WRITE,
            body: { meta: { reason: options.reason } },
            ...signalOption(options.signal),
          }),
        operation,
        (value) => toApproval(value, operation),
      );
    },
  };
}
