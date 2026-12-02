import { jsonApiAccept, listQuery, signalOption } from "@funduslabs/api-client";
import { jsonApi } from "../http/jsonApi.ts";
import type { ApprovalsResource } from "../interfaces/ApprovalsResource.ts";
import type { GatewayApi } from "../interfaces/GatewayApi.ts";
import { requireApprovalId } from "./requireApprovalId.ts";
import { toApproval } from "./toApproval.ts";

/** The operation of the list, for errors. */
const LIST = "GET /v1/approvals";

/** The headers of a command with a JSON:API document; the gateway refuses `application/json` (`415`). */
const JSON_API_WRITE = { ...jsonApiAccept, "content-type": "application/vnd.api+json" };

/** The approval requests of the caller's tenant (`/v1/approvals`). */
export function createApprovalsResource(api: GatewayApi): ApprovalsResource {
  return {
    ...jsonApi.listOperations((input, after, signal) =>
      jsonApi.readResourcePage(
        () =>
          api.GET("/v1/approvals", {
            params: { query: listQuery(input, after) },
            headers: jsonApiAccept,
            ...signalOption(signal),
          }),
        LIST,
        (value) => toApproval(value, LIST),
      ),
    ),
    get: (id, options) => {
      const operation = "GET /v1/approvals/{id}";
      return jsonApi.readDocument(
        () =>
          api.GET("/v1/approvals/{id}", {
            params: { path: { id: requireApprovalId(id) } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        operation,
        (value) => toApproval(value, operation),
      );
    },
    approve: (id, options) => {
      const operation = "POST /v1/approvals/{id}/approve";
      return jsonApi.readDocument(
        () =>
          api.POST("/v1/approvals/{id}/approve", {
            params: { path: { id: requireApprovalId(id) } },
            headers: JSON_API_WRITE,
            body: { meta: options?.reason === undefined ? {} : { reason: options.reason } },
            ...signalOption(options?.signal),
          }),
        operation,
        (value) => toApproval(value, operation),
      );
    },
    reject: (id, options) => {
      const operation = "POST /v1/approvals/{id}/reject";
      return jsonApi.readDocument(
        () =>
          api.POST("/v1/approvals/{id}/reject", {
            params: { path: { id: requireApprovalId(id) } },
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
