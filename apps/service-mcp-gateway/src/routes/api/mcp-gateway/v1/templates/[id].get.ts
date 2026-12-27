import { JSON_API_MEDIA_TYPE, readValidatedPath, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { getTemplate } from "../../../../../modules/templates/services/getTemplate.ts";
import { templatePathSchema } from "../../../../../modules/templates/schemas/templatePathSchema.ts";
import { templatesDocumentSchema } from "../../../../../modules/templates/schemas/templatesDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getTemplate",
    tags: ["templates"],
    summary: "Get a catalog template",
    description:
      "One catalog template. Needs `mcp-gateway.manage_servers`; an id the catalog does not have is `404`.",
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
      {
        name: "id",
        in: "path",
        required: true,
        schema: { type: "string", pattern: "^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$", maxLength: 64 },
        description: "The template's id.",
      },
    ],
    responses: {
      "200": {
        description: "OK",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/TemplatesDocument" } },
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

/** `GET /v1/templates/{id}`: Get a catalog template. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getTemplate"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: templatesDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, templatePathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const result = await getTemplate(context.value, path.value.id);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
