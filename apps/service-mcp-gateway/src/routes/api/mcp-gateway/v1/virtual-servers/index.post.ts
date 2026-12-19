import { jsonApiMediaType, readValidatedRequestBody, toHttpError } from "@fundusstack/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../http/middlewares/authenticatedOperation.ts";
import { idempotency } from "../../../../../http/middlewares/idempotency.ts";
import { operationResponses } from "../../../../../http/middlewares/operationResponses.ts";
import { readRequestContext } from "../../../../../http/readRequestContext.ts";
import { createVirtualServer } from "../../../../../modules/virtualServers/services/createVirtualServer.ts";
import { virtualServersCreateDocumentSchema } from "../../../../../modules/virtualServers/schemas/virtualServersCreateDocumentSchema.ts";
import { virtualServersDocumentSchema } from "../../../../../modules/virtualServers/schemas/virtualServersDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "createVirtualServer",
    tags: ["virtual-servers"],
    summary: "Create a virtual server",
    description:
      "Bundles tools of several approved servers under one MCP URL, `https://{tenantHost}/api/mcp-gateway/v1/mcp/{slug}`. Every tool keeps the exposed name of its server (`<prefix>__<name>`), so tools of different servers never collide. The slug is unique in the tenant (`409` `virtual_server_slug_taken`) and immutable; each tool must be a tool of the tenant whose server is `approved` (`422` `tool_not_selectable`). A virtual server is no access boundary: whoever connects sees only the tools they may call.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [{ $ref: "#/components/parameters/IdempotencyKey" }],
    requestBody: {
      required: true,
      content: {
        "application/vnd.api+json": { schema: { $ref: "#/components/schemas/VirtualServersCreateDocument" } },
      },
    },
    responses: {
      "201": {
        description: "Created",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/VirtualServersDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
      "409": {
        description:
          "Another virtual server of the tenant has the slug (`code`: `virtual_server_slug_taken`), or two tools have the same exposed name (`exposed_name_taken`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "422": {
        description:
          "A tool does not exist in the tenant or its server is not approved (`code`: `tool_not_selectable`; `source.pointer` names it).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.manage_servers",
    "x-fundus-events": ["mcp-gateway.virtual_server.created"],
  },
});

/** `POST /v1/virtual-servers`: Create a virtual server. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("createVirtualServer"),
    idempotency(),
    operationResponses({
      "201": { contentType: jsonApiMediaType, schema: virtualServersDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const document = await readValidatedRequestBody(event, {
      contentType: jsonApiMediaType,
      schema: virtualServersCreateDocumentSchema,
    });
    if (!document.isOk) throw toHttpError(document.error);
    const result = await createVirtualServer(context.value, document.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
