import { JSON_API_MEDIA_TYPE, readValidatedQuery, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { listServers } from "../../../../../modules/servers/services/listServers.ts";
import { listServersQuerySchema } from "../../../../../modules/servers/schemas/listServersQuerySchema.ts";
import { serversListDocumentSchema } from "../../../../../modules/servers/schemas/serversListDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "listServers",
    tags: ["servers"],
    summary: "List the servers",
    description:
      "The tenant's registered servers. Needs `mcp-gateway.use` and, to read servers, any console permission as well (`mcp-gateway.manage_servers`, `mcp-gateway.approve_servers` or `mcp-gateway.use_kill_switch`); without them it is `403`. Default order: oldest first.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[servers]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `servers` to return; the others are left out.",
      },
      { $ref: "#/components/parameters/PageSize" },
      { $ref: "#/components/parameters/PageAfter" },
      { $ref: "#/components/parameters/PageBefore" },
      {
        name: "filter[status]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated statuses (`discovery_pending`, `pending_approval`, `approved`, `rejected`, `blocked`); any of them matches.",
      },
      {
        name: "filter[owner]",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated user or team ids; any of them matches.",
      },
      {
        name: "filter[search]",
        in: "query",
        schema: { type: "string", maxLength: 100 },
        description: "Text found, ignoring case, in the name, description or prefix.",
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
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ServersListDocument" } },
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

/** `GET /v1/servers`: List the servers. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("listServers"),
    operationResponses({ "200": { contentType: JSON_API_MEDIA_TYPE, schema: serversListDocumentSchema } }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const query = await readValidatedQuery(event, { schema: listServersQuerySchema });
    if (!query.isOk) throw toHttpError(query.error);
    const result = await listServers(context.value, query.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
