import { JSON_API_MEDIA_TYPE, readValidatedQuery, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { listPermissions } from "../../../../../modules/permissions/services/listPermissions.ts";
import { listPermissionsQuerySchema } from "../../../../../modules/permissions/schemas/listPermissionsQuerySchema.ts";
import { permissionsListDocumentSchema } from "../../../../../modules/permissions/schemas/permissionsListDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "listPermissions",
    tags: ["permissions"],
    summary: "List the permissions",
    description:
      "The tenant's grants: of a server (with its tools), of a tool, or of a user, service account or team. A subject filter lists the grants to that subject directly; whether a person may call a tool through their teams answers `getToolPermissionCheck`. Readable with `mcp-gateway.manage_servers`; without it it is `403`. Default order: oldest first.",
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
      { $ref: "#/components/parameters/PageSize" },
      { $ref: "#/components/parameters/PageAfter" },
      { $ref: "#/components/parameters/PageBefore" },
      {
        name: "filter[server]",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated server ids: grants on the server and on its tools.",
      },
      {
        name: "filter[tool]",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated tool ids.",
      },
      {
        name: "filter[subject]",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated user, service account or team ids: grants to them directly.",
      },
      {
        name: "filter[access]",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated accesses (`tools`, `prompts`, `resources`, `sampling`).",
      },
      {
        name: "sort",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated, `-` for descending. Fields: `createdAt`.",
      },
    ],
    responses: {
      "200": {
        description: "OK",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/PermissionsListDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.manage_servers",
    "x-fundus-events": [],
  },
});

/** `GET /v1/permissions`: List the permissions. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("listPermissions"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: permissionsListDocumentSchema },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const query = await readValidatedQuery(event, { schema: listPermissionsQuerySchema });
    if (!query.isOk) throw toHttpError(query.error);
    const result = await listPermissions(context.value, query.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
