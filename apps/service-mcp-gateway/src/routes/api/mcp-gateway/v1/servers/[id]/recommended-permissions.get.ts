import {
  JSON_API_MEDIA_TYPE,
  readValidatedPath,
  readValidatedQuery,
  toHttpError,
} from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../../services/readRequestContext.ts";
import { listRecommendedPermissions } from "../../../../../../modules/servers/services/listRecommendedPermissions.ts";
import { listRecommendedPermissionsQuerySchema } from "../../../../../../modules/servers/schemas/listRecommendedPermissionsQuerySchema.ts";
import { recommendedPermissionsListDocumentSchema } from "../../../../../../modules/servers/schemas/recommendedPermissionsListDocumentSchema.ts";
import { serverPathSchema } from "../../../../../../modules/servers/schemas/serverPathSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "listRecommendedPermissions",
    tags: ["templates"],
    summary: "List the recommended permissions of a server",
    description:
      "The recommended permissions of the catalog template the server was registered from, in the template's current version, resolved against the server's tools by their upstream names: the tools found and the names the server does not list. A page of them in the template's order. The strong `ETag` covers the server's version and all recommendations as resolved, on every page; `applyRecommendedPermissions` needs it as `If-Match`. Empty for a server without a template, or whose template is no longer in the catalog. Needs `mcp_gateway/server#manage`; a server that is missing, of another tenant or not manageable is `404`.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[recommended-permissions]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `recommended-permissions` to return; the others are left out.",
      },
      { $ref: "#/components/parameters/Id" },
      { $ref: "#/components/parameters/PageSize" },
      { $ref: "#/components/parameters/PageAfter" },
      { $ref: "#/components/parameters/PageBefore" },
    ],
    responses: {
      "200": {
        description: "OK",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": {
            schema: { $ref: "#/components/schemas/RecommendedPermissionsListDocument" },
          },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "404": { $ref: "#/components/responses/NotFound" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp_gateway/server#manage",
    "x-fundus-events": [],
  },
});

/** `GET /v1/servers/{id}/recommended-permissions`: List the recommended permissions of a server. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("listRecommendedPermissions"),
    operationResponses({
      "200": {
        contentType: JSON_API_MEDIA_TYPE,
        schema: recommendedPermissionsListDocumentSchema,
        headers: ["ETag"],
      },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, serverPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const query = await readValidatedQuery(event, { schema: listRecommendedPermissionsQuerySchema });
    if (!query.isOk) throw toHttpError(query.error);
    const result = await listRecommendedPermissions(context.value, {
      serverId: path.value.id,
      query: query.value,
    });
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
