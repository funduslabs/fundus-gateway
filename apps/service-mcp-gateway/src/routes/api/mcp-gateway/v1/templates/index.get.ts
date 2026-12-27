import { JSON_API_MEDIA_TYPE, readValidatedQuery, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { listTemplates } from "../../../../../modules/templates/services/listTemplates.ts";
import { listTemplatesQuerySchema } from "../../../../../modules/templates/schemas/listTemplatesQuerySchema.ts";
import { templatesListDocumentSchema } from "../../../../../modules/templates/schemas/templatesListDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "listTemplates",
    tags: ["templates"],
    summary: "List the catalog templates",
    description:
      "The catalog templates of the installation: those that ship with the gateway and those of the files in its configuration, the same for every tenant. Each says how to register a vendor's MCP server: the URL with its tenant-specific variables, the credential mode and OAuth setup, the recommended permissions, and descriptions in English and German. A page of the catalog, ordered by vendor and name. Needs `mcp-gateway.manage_servers`.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[templates]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `templates` to return; the others are left out.",
      },
      { $ref: "#/components/parameters/PageSize" },
      { $ref: "#/components/parameters/PageAfter" },
      { $ref: "#/components/parameters/PageBefore" },
    ],
    responses: {
      "200": {
        description: "OK",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/TemplatesListDocument" } },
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

/** `GET /v1/templates`: List the catalog templates. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("listTemplates"),
    operationResponses({ "200": { contentType: JSON_API_MEDIA_TYPE, schema: templatesListDocumentSchema } }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const query = await readValidatedQuery(event, { schema: listTemplatesQuerySchema });
    if (!query.isOk) throw toHttpError(query.error);
    const result = await listTemplates(context.value, query.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
