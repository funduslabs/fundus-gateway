import { JSON_API_MEDIA_TYPE, readValidatedQuery, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { listVirtualServers } from "../../../../../modules/virtualServers/services/listVirtualServers.ts";
import { listVirtualServersQuerySchema } from "../../../../../modules/virtualServers/schemas/listVirtualServersQuerySchema.ts";
import { virtualServersListDocumentSchema } from "../../../../../modules/virtualServers/schemas/virtualServersListDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "listVirtualServers",
    tags: ["virtual-servers"],
    summary: "List the virtual servers",
    description:
      "The tenant's virtual servers with their tools. Readable with `mcp-gateway.manage_servers`; without it it is `403`. Default order: oldest first.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[virtual-servers]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `virtual-servers` to return; the others are left out.",
      },
      { $ref: "#/components/parameters/PageSize" },
      { $ref: "#/components/parameters/PageAfter" },
      { $ref: "#/components/parameters/PageBefore" },
      {
        name: "filter[search]",
        in: "query",
        schema: { type: "string", maxLength: 100 },
        description: "Text found, ignoring case, in the name, slug or description; no NUL.",
      },
      {
        name: "sort",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated, `-` for descending. Fields: `createdAt`, `name`.",
      },
    ],
    responses: {
      "200": {
        description: "OK",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/VirtualServersListDocument" } },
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

/** `GET /v1/virtual-servers`: List the virtual servers. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("listVirtualServers"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: virtualServersListDocumentSchema },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const query = await readValidatedQuery(event, { schema: listVirtualServersQuerySchema });
    if (!query.isOk) throw toHttpError(query.error);
    const result = await listVirtualServers(context.value, query.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
