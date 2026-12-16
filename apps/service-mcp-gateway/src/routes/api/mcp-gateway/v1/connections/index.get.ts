import { jsonApiMediaType, readValidatedQuery } from "@fundusstack/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../../../http/readRequestContext.ts";
import {
  connectionsListDocumentSchema,
  listConnections,
  listConnectionsQuerySchema,
} from "../../../../../modules/connections/index.ts";
import { orHttpError } from "../../../../../http/orHttpError.ts";

defineRouteMeta({
  openAPI: {
    operationId: "listConnections",
    tags: ["connections"],
    summary: "List your connections",
    description:
      "The caller's own connections to target systems (\"My connections\"): per connection its server, whether calls use it (`active`) or the person has to connect again (`broken`), when they connected and when the gateway last sent its token. Never a token. Nobody lists another person's connections; a service account has none. Default order: newest first.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[connections]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `connections` to return; the others are left out.",
      },
      { $ref: "#/components/parameters/PageSize" },
      { $ref: "#/components/parameters/PageAfter" },
      { $ref: "#/components/parameters/PageBefore" },
      {
        name: "filter[server]",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated server ids.",
      },
      {
        name: "sort",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated, `-` for descending. Fields: `connectedAt`.",
      },
    ],
    responses: {
      "200": {
        description: "OK",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ConnectionsListDocument" } },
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

/** `GET /v1/connections`: List your connections. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("listConnections"),
    operationResponses({ "200": { contentType: jsonApiMediaType, schema: connectionsListDocumentSchema } }),
  ],
  handler: async (event) => {
    const query = orHttpError(await readValidatedQuery(event, { schema: listConnectionsQuerySchema }));
    return listConnections(readRequestContext(event), query);
  },
});
