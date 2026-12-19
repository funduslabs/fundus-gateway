import { jsonApiMediaType, readValidatedPath, toHttpError } from "@fundusstack/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../../http/middlewares/authenticatedOperation.ts";
import { operationResponses } from "../../../../../../http/middlewares/operationResponses.ts";
import { readRequestContext } from "../../../../../../http/readRequestContext.ts";
import { catalogVirtualServerPathSchema } from "../../../../../../modules/catalog/schemas/catalogVirtualServerPathSchema.ts";
import { catalogVirtualServersDocumentSchema } from "../../../../../../modules/catalog/schemas/catalogVirtualServersDocumentSchema.ts";
import { getCatalogVirtualServer } from "../../../../../../modules/catalog/services/getCatalogVirtualServer.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getCatalogVirtualServer",
    tags: ["catalog"],
    summary: "Get a virtual server of the catalog",
    description:
      "One virtual server with the tools of its approved servers, their descriptions in English and German, whether the caller can use each now and, if not, why, and whether a tool needs a personal connection. Readable by every holder of `mcp-gateway.use`; access is asked of SpiceDB for the caller and never cached. A virtual server that is missing, of another tenant or without a tool of an approved server is `404`.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[catalog-virtual-servers]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `catalog-virtual-servers` to return; the others are left out.",
      },
      { $ref: "#/components/parameters/Id" },
    ],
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
    "x-fundus-permission": "mcp-gateway.use",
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
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, catalogVirtualServerPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const result = await getCatalogVirtualServer(context.value, path.value.id);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
