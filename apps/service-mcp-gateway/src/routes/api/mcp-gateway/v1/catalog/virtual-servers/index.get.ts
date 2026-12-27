import { JSON_API_MEDIA_TYPE, readValidatedQuery, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../../services/readRequestContext.ts";
import { catalogVirtualServersListDocumentSchema } from "../../../../../../modules/catalog/schemas/catalogVirtualServersListDocumentSchema.ts";
import { listCatalogVirtualServers } from "../../../../../../modules/catalog/services/listCatalogVirtualServers.ts";
import { listCatalogVirtualServersQuerySchema } from "../../../../../../modules/catalog/schemas/listCatalogVirtualServersQuerySchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "listCatalogVirtualServers",
    tags: ["catalog"],
    summary: "List the virtual servers of the catalog",
    description:
      "The tenant's virtual servers that offer at least one tool, each with the tools of its approved servers, their descriptions in English and German, and whether the caller can use each now and, if not, why (.docs/api.md rule 6). Tools of blocked, rejected or removed servers are not shown. Readable by every holder of `mcp-gateway.use`; access is asked of SpiceDB for the caller on every request and never cached. A search matching a virtual server's own name, slug or description shows all its tools; one matching only some of its tools shows those. Default order: by name.",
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
      {
        name: "page[size]",
        in: "query",
        schema: { type: "integer", minimum: 1, maximum: 50, default: 20 },
        description:
          "Virtual servers per page; a page can hold fewer when `filter[isUsable]` leaves one without tools.",
      },
      { $ref: "#/components/parameters/PageAfter" },
      { $ref: "#/components/parameters/PageBefore" },
      {
        name: "filter[search]",
        in: "query",
        schema: { type: "string", maxLength: 100 },
        description:
          "Text found, ignoring case, in the name, slug or description of a virtual server, or in the exposed name, name, title or description of one of its tools, including the template's descriptions in English and German; no NUL.",
      },
      {
        name: "filter[isUsable]",
        in: "query",
        schema: { type: "string", enum: ["true", "false"] },
        description:
          "`true` keeps the tools the caller can use now, `false` those they cannot; a virtual server left without tools is not listed.",
      },
      {
        name: "sort",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated, `-` for descending. Fields: `name`, `slug`.",
      },
    ],
    responses: {
      "200": {
        description: "OK",
        headers: { "Cache-Control": { $ref: "#/components/headers/NoStore" } },
        content: {
          "application/vnd.api+json": {
            schema: { $ref: "#/components/schemas/CatalogVirtualServersListDocument" },
          },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.use",
    "x-fundus-events": [],
  },
});

/** `GET /v1/catalog/virtual-servers`: List the virtual servers of the catalog. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("listCatalogVirtualServers"),
    operationResponses({
      "200": {
        contentType: JSON_API_MEDIA_TYPE,
        schema: catalogVirtualServersListDocumentSchema,
        headers: ["Cache-Control"],
      },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const query = await readValidatedQuery(event, { schema: listCatalogVirtualServersQuerySchema });
    if (!query.isOk) throw toHttpError(query.error);
    const result = await listCatalogVirtualServers(context.value, query.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
