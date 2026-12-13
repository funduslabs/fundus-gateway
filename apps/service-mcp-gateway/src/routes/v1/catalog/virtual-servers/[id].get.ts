import { jsonApiMediaType, readValidatedPath } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../../http/readRequestContext.ts";
import {
  catalogVirtualServerPathSchema,
  catalogVirtualServersDocumentSchema,
  getCatalogVirtualServer,
} from "../../../../modules/catalog/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getCatalogVirtualServer",
    tags: ["catalog"],
    summary: "Get a virtual server of the catalog",
    description:
      "One virtual server with the tools of its approved servers, their descriptions in English and German, whether the caller can use each now and, if not, why, and whether a tool needs a personal connection (ADR 0014). Readable by every holder of `mcp_gateway.use`; access is asked of SpiceDB for the caller and never cached. A virtual server that is missing, of another tenant or without a tool of an approved server is `404`.",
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
        headers: {
          ETag: { $ref: "#/components/headers/ETag" },
          "Cache-Control": { $ref: "#/components/headers/NoStore" },
        },
        content: {
          "application/vnd.api+json": {
            schema: { $ref: "#/components/schemas/CatalogVirtualServersDocument" },
          },
        },
      },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
      "404": { $ref: "#/components/responses/NotFound" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp_gateway.use; per tool mcp_gateway/tool#admit",
    "x-fundus-events": [],
  },
});

/** `GET /v1/catalog/virtual-servers/{id}`: Get a virtual server of the catalog. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getCatalogVirtualServer"),
    operationResponses({
      "200": {
        contentType: jsonApiMediaType,
        schema: catalogVirtualServersDocumentSchema,
        headers: ["ETag", "Cache-Control"],
      },
    }),
  ],
  handler: async (event) => {
    const path = await readValidatedPath(event, catalogVirtualServerPathSchema);
    return getCatalogVirtualServer(readRequestContext(event), path.id);
  },
});
