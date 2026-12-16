import { jsonApiMediaType, readValidatedQuery } from "@fundusstack/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../../../http/readRequestContext.ts";
import {
  listTemplates,
  listTemplatesQuerySchema,
  templatesListDocumentSchema,
} from "../../../../../modules/templates/index.ts";
import { orHttpError } from "../../../../../http/orHttpError.ts";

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
    operationResponses({ "200": { contentType: jsonApiMediaType, schema: templatesListDocumentSchema } }),
  ],
  handler: async (event) => {
    const query = orHttpError(await readValidatedQuery(event, { schema: listTemplatesQuerySchema }));
    return listTemplates(readRequestContext(event), query);
  },
});
