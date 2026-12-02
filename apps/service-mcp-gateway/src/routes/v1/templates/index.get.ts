import { jsonApiMediaType } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../http/readRequestContext.ts";
import { listTemplates, templatesListDocumentSchema } from "../../../modules/templates/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "listTemplates",
    tags: ["templates"],
    summary: "List the catalog templates",
    description:
      "The catalog templates of the installation (ADR 0010): those that ship with the gateway and those of the files in its configuration, the same for every tenant. Each says how to register a vendor's MCP server: the URL with its tenant-specific variables, the credential mode and OAuth setup, the recommended permissions, and descriptions in English and German. The whole catalog, ordered by vendor and name. Needs `mcp_gateway.manage_servers`.",
    servers: [
      {
        url: "https://{tenantHost}/api/mcp-gateway",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    responses: {
      "200": {
        description: "OK",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/TemplatesListDocument" } },
        },
      },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp_gateway.manage_servers",
    "x-fundus-events": [],
  },
});

/** `GET /v1/templates`: List the catalog templates. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("listTemplates"),
    operationResponses({ "200": { contentType: jsonApiMediaType, schema: templatesListDocumentSchema } }),
  ],
  handler: (event) => listTemplates(readRequestContext(event)),
});
