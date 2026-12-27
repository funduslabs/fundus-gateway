import { JSON_API_MEDIA_TYPE, readValidatedPath, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { getPermission } from "../../../../../modules/permissions/services/getPermission.ts";
import { permissionPathSchema } from "../../../../../modules/permissions/schemas/permissionPathSchema.ts";
import { permissionsDocumentSchema } from "../../../../../modules/permissions/schemas/permissionsDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getPermission",
    tags: ["permissions"],
    summary: "Get a permission",
    description:
      "One grant with its strong `ETag`, which `deletePermission` needs. Readable with `mcp-gateway.manage_servers`; without it the caller is refused with `403` before anything is looked up, and a grant that is missing or of another tenant is `404`.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[permissions]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `permissions` to return; the others are left out.",
      },
      { $ref: "#/components/parameters/Id" },
    ],
    responses: {
      "200": {
        description: "OK",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/PermissionsDocument" } },
        },
      },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
      "404": { $ref: "#/components/responses/NotFound" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.manage_servers",
    "x-fundus-events": [],
  },
});

/** `GET /v1/permissions/{id}`: Get a permission. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getPermission"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: permissionsDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, permissionPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const result = await getPermission(context.value, path.value.id);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
