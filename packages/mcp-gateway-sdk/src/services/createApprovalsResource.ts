import {
  type IApiError,
  jsonApiAccept,
  listQuery,
  type IRequestSettings,
  signalOption,
} from "@fundusstack/platform-sdk/api";
import type { IResult } from "@fundusstack/platform-sdk/core";
import { jsonApi } from "./jsonApi.ts";
import type { IApproval } from "../interfaces/IApproval.ts";
import type { IApprovalsResource } from "../interfaces/IApprovalsResource.ts";
import type { IApproveApprovalArgs } from "../interfaces/IApproveApprovalArgs.ts";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { IRejectApprovalArgs } from "../interfaces/IRejectApprovalArgs.ts";
import { toApproval } from "./toApproval.ts";
import { requireResourceId } from "./requireResourceId.ts";

/** The operation of the list, for errors. */
const LIST = "GET /v1/approvals";

/** The headers of a command with a JSON:API document; the gateway refuses `application/json` (`415`). */
const JSON_API_WRITE = { ...jsonApiAccept, "content-type": "application/vnd.api+json" };

/**
 * `GET /v1/approvals/{id}`: one approval request.
 *
 * @param api - The `openapi-fetch` client the request is sent with.
 * @param id - The id of the approval request.
 * @param options - The signal that cancels the request.
 * @returns The approval request, or the error of the request.
 */
async function getApproval(
  api: IGatewayApi,
  id: string,
  options: IRequestSettings | undefined,
): Promise<IResult<IApproval, IApiError>> {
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
}

/**
 * `POST /v1/approvals/{id}/approve`: approves an approval request.
 *
 * @param api - The `openapi-fetch` client the request is sent with.
 * @param id - The id of the approval request.
 * @param options - The reason of the decision and the signal that cancels the request.
 * @returns The approved request, or the error of the request.
 */
async function approveApproval(
  api: IGatewayApi,
  id: string,
  options: IApproveApprovalArgs | undefined,
): Promise<IResult<IApproval, IApiError>> {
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
}

/**
 * `POST /v1/approvals/{id}/reject`: rejects an approval request with a reason.
 *
 * @param api - The `openapi-fetch` client the request is sent with.
 * @param id - The id of the approval request.
 * @param options - The reason of the decision and the signal that cancels the request.
 * @returns The rejected request, or the error of the request.
 */
async function rejectApproval(
  api: IGatewayApi,
  id: string,
  options: IRejectApprovalArgs,
): Promise<IResult<IApproval, IApiError>> {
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
}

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
    get: (id, options) => getApproval(api, id, options),
    approve: (id, options) => approveApproval(api, id, options),
    reject: (id, options) => rejectApproval(api, id, options),
  };
}
