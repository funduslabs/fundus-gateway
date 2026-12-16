import { jsonApiMediaType, readValidatedPath } from "@fundusstack/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../../../http/readRequestContext.ts";
import {
  getPermission,
  permissionPathSchema,
  permissionsDocumentSchema,
} from "../../../../../modules/permissions/index.ts";
import { orHttpError } from "../../../../../http/orHttpError.ts";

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
      "200": { contentType: jsonApiMediaType, schema: permissionsDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const path = orHttpError(await readValidatedPath(event, permissionPathSchema));
    return getPermission(readRequestContext(event), path.id);
  },
});
