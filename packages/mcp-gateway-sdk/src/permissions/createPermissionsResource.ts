import { jsonApiAccept, listQuery, signalOption } from "@funduslabs/api-client";
import { jsonApi } from "../http/jsonApi.ts";
import type { GatewayApi } from "../interfaces/GatewayApi.ts";
import type { PermissionsResource } from "../interfaces/PermissionsResource.ts";
import { readVersionedPermission } from "./readVersionedPermission.ts";
import { requirePrefixedId } from "./requirePrefixedId.ts";
import { toPermission } from "./toPermission.ts";
import { toToolPermissionCheck } from "./toToolPermissionCheck.ts";

/** The operation of the list, for errors. */
const LIST = "GET /v1/permissions";

/** The headers of a write with a JSON:API document; the gateway refuses `application/json` (`415`). */
const JSON_API_WRITE = { ...jsonApiAccept, "content-type": "application/vnd.api+json" };

/** The grants of the caller's tenant (`/v1/permissions`) and the tool check. */
export function createPermissionsResource(api: GatewayApi): PermissionsResource {
  return {
    ...jsonApi.listOperations((input, after, signal) =>
      jsonApi.readResourcePage(
        () =>
          api.GET("/v1/permissions", {
            params: { query: listQuery(input, after) },
            headers: jsonApiAccept,
            ...signalOption(signal),
          }),
        LIST,
        (value) => toPermission(value, LIST),
      ),
    ),
    create: async (grant, options) => {
      const subject = { ...grant.subject, includeSubteams: grant.subject.includeSubteams ?? false };
      const relationships =
        grant.toolId === undefined
          ? {
              server: {
                data: { type: "servers" as const, id: requirePrefixedId(grant.serverId, "srv", "a server") },
              },
            }
          : {
              tool: {
                data: { type: "tools" as const, id: requirePrefixedId(grant.toolId, "tol", "a tool") },
              },
            };
      return readVersionedPermission(
        () =>
          api.POST("/v1/permissions", {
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
    },
    get: (id, options) =>
      readVersionedPermission(
        () =>
          api.GET("/v1/permissions/{id}", {
            params: { path: { id: requirePrefixedId(id, "pgr", "a permission") } },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        "GET /v1/permissions/{id}",
      ),
    delete: async (id, options) => {
      const { error, response } = await jsonApi.answerOf(
        api.DELETE("/v1/permissions/{id}", {
          params: {
            path: { id: requirePrefixedId(id, "pgr", "a permission") },
            header: { "If-Match": options.ifMatch },
          },
          ...signalOption(options.signal),
        }),
      );
      if (!response.ok) throw jsonApi.toError(response, error);
    },
    checkTool: (toolId, subject, options) =>
      jsonApi.readDocument(
        () =>
          api.GET("/v1/tools/{id}/permission-check", {
            params: {
              path: { id: requirePrefixedId(toolId, "tol", "a tool") },
              query: { subjectType: subject.type, subjectId: subject.id },
            },
            headers: jsonApiAccept,
            ...signalOption(options?.signal),
          }),
        "GET /v1/tools/{id}/permission-check",
        (value) => toToolPermissionCheck(value, toolId),
      ),
  };
}
