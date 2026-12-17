import { jsonApiMediaType, readValidatedPath, toHttpError } from "@fundusstack/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../../../http/readRequestContext.ts";
import {
  connectionPathSchema,
  connectionsDocumentSchema,
  getConnection,
} from "../../../../../modules/connections/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getConnection",
    tags: ["connections"],
    summary: "Get your connection",
    description:
      "One of the caller's own connections with its strong `ETag`, which `deleteConnection` needs. Never contains a token. A connection that is missing, of another person or of another tenant is `404`. Needs `mcp-gateway.use`.",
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
      { $ref: "#/components/parameters/Id" },
    ],
    responses: {
      "200": {
        description: "OK",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ConnectionsDocument" } },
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

/** `GET /v1/connections/{id}`: Get your connection. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getConnection"),
    operationResponses({
      "200": { contentType: jsonApiMediaType, schema: connectionsDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, connectionPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const result = await getConnection(context.value, path.value.id);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
