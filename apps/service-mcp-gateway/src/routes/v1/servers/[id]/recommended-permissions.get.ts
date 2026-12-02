import { jsonApiMediaType, readValidatedPath } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../../http/readRequestContext.ts";
import {
  listRecommendedPermissions,
  recommendedPermissionsListDocumentSchema,
  serverPathSchema,
} from "../../../../modules/servers/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "listRecommendedPermissions",
    tags: ["templates"],
    summary: "List the recommended permissions of a server",
    description:
      "The recommended permissions of the catalog template the server was registered from, in the template's current version, resolved against the server's tools by their upstream names: the tools found and the names the server does not list. The strong `ETag` covers the server's version and the recommendations as resolved; `applyRecommendedPermissions` needs it as `If-Match`. Empty for a server without a template, or whose template is no longer in the catalog. Needs `mcp_gateway/server#manage`; a server that is missing, of another tenant or not manageable is `404`.",
    servers: [
      {
        url: "https://{tenantHost}/api/mcp-gateway",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [{ $ref: "#/components/parameters/Id" }],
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
      "401": { $ref: "#/components/responses/Unauthorized" },
      "404": { $ref: "#/components/responses/NotFound" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp_gateway.manage_servers (server#manage)",
    "x-fundus-events": [],
  },
});

/** `GET /v1/servers/{id}/recommended-permissions`: List the recommended permissions of a server. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("listRecommendedPermissions"),
    operationResponses({
      "200": {
        contentType: jsonApiMediaType,
        schema: recommendedPermissionsListDocumentSchema,
        headers: ["ETag"],
      },
    }),
  ],
  handler: async (event) => {
    const path = await readValidatedPath(event, serverPathSchema);
    return listRecommendedPermissions(readRequestContext(event), path.id);
  },
});
