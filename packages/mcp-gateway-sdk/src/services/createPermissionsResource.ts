import { jsonApiAccept, listQuery, signalOption } from "@fundusstack/platform-sdk/api";
import { jsonApi } from "./jsonApi.ts";
import type { IGatewayApi } from "../interfaces/IGatewayApi.ts";
import type { IPermissionsResource } from "../interfaces/IPermissionsResource.ts";
import { readVersionedPermission } from "./readVersionedPermission.ts";
import { toPermission } from "./toPermission.ts";
import { toToolPermissionCheck } from "./toToolPermissionCheck.ts";
import { requireResourceId } from "./requireResourceId.ts";
import { sendWithoutContent } from "./sendWithoutContent.ts";

/** The operation of the list, for errors. */
const LIST = "GET /v1/permissions";

/** The headers of a write with a JSON:API document; the gateway refuses `application/json` (`415`). */
const JSON_API_WRITE = { ...jsonApiAccept, "content-type": "application/vnd.api+json" };

/**
 * `create` of the permissions: `POST /v1/permissions`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that grants a permission on a server or a tool.
 */
function permissionCreateOf(api: IGatewayApi): IPermissionsResource["create"] {
  return async (grant, options) => {
    const subject = {
      ...grant.subject,
      shouldIncludeSubteams: grant.subject.shouldIncludeSubteams ?? false,
    };
    const target =
      grant.toolId === undefined
        ? requireResourceId(grant.serverId, "a server")
        : requireResourceId(grant.toolId, "a tool");
    if (!target.isOk) return target;
    const relationships =
      grant.toolId === undefined
        ? { server: { data: { type: "servers" as const, id: target.value } } }
        : { tool: { data: { type: "tools" as const, id: target.value } } };
    return readVersionedPermission(
      () =>
        api.POST("/api/mcp-gateway/v1/permissions", {
          headers: {
            ...JSON_API_WRITE,
            ...(options?.idempotencyKey === undefined ? {} : { "Idempotency-Key": options.idempotencyKey }),
          },
          body: {
            data: { type: "permissions", attributes: { access: grant.access, subject }, relationships },
          },
          ...signalOption(options?.signal),
        }),
      "POST /v1/permissions",
    );
  };
}

/**
 * `get` of the permissions: `GET /v1/permissions/{id}`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that reads one grant with its version.
 */
function permissionGetOf(api: IGatewayApi): IPermissionsResource["get"] {
  return async (id, options) => {
    const checkedId = requireResourceId(id, "a permission");
    if (!checkedId.isOk) return checkedId;
    return readVersionedPermission(
      () =>
        api.GET("/api/mcp-gateway/v1/permissions/{id}", {
          params: { path: { id: checkedId.value } },
          headers: jsonApiAccept,
          ...signalOption(options?.signal),
        }),
      "GET /v1/permissions/{id}",
    );
  };
}

/**
 * `delete` of the permissions: `DELETE /v1/permissions/{id}`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that revokes one grant.
 */
function permissionDeleteOf(api: IGatewayApi): IPermissionsResource["delete"] {
  return async (id, options) => {
    const checkedId = requireResourceId(id, "a permission");
    if (!checkedId.isOk) return checkedId;
    return sendWithoutContent(
      api.DELETE("/api/mcp-gateway/v1/permissions/{id}", {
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
 * `checkTool` of the permissions: `GET /v1/tools/{id}/permission-check`.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The operation that checks whether a subject may call a tool.
 */
function permissionCheckToolOf(api: IGatewayApi): IPermissionsResource["checkTool"] {
  return async (toolId, subject, options) => {
    const checkedToolId = requireResourceId(toolId, "a tool");
    if (!checkedToolId.isOk) return checkedToolId;
    return jsonApi.readDocument(
      () =>
        api.GET("/api/mcp-gateway/v1/tools/{id}/permission-check", {
          params: {
            path: { id: checkedToolId.value },
            query: { subjectType: subject.type, subjectId: subject.id },
          },
          headers: jsonApiAccept,
          ...signalOption(options?.signal),
        }),
      "GET /v1/tools/{id}/permission-check",
      (value) => toToolPermissionCheck(value, toolId),
    );
  };
}

/**
 * The grants of the caller's tenant (`/v1/permissions`) and the tool check.
 *
 * @param api - The `openapi-fetch` client the requests are sent with.
 * @returns The `permissions` resource of the client.
 */
export function createPermissionsResource(api: IGatewayApi): IPermissionsResource {
  return {
    ...jsonApi.listOperations(async (input, after, signal) => {
      const query = listQuery(input, after);
      if (!query.isOk) return query;
      return jsonApi.readResourcePage(
        () =>
          api.GET("/api/mcp-gateway/v1/permissions", {
            params: { query: query.value },
            headers: jsonApiAccept,
            ...signalOption(signal),
          }),
        LIST,
        (value) => toPermission(value, LIST),
      );
    }),
    create: permissionCreateOf(api),
    get: permissionGetOf(api),
    delete: permissionDeleteOf(api),
    checkTool: permissionCheckToolOf(api),
  };
}
