import { JSON_API_MEDIA_TYPE, readValidatedPath, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { getServer } from "../../../../../modules/servers/services/getServer.ts";
import { serverPathSchema } from "../../../../../modules/servers/schemas/serverPathSchema.ts";
import { serversDocumentSchema } from "../../../../../modules/servers/schemas/serversDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getServer",
    tags: ["servers"],
    summary: "Get a server",
    description:
      "One registered server with its strong `ETag`, which `updateServer` and `deleteServer` need. Needs `mcp-gateway.use` and, to read servers, any console permission as well; without them the caller is refused with `403` before anything is looked up, and a server that is missing or of another tenant is `404`.",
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
      { $ref: "#/components/parameters/Id" },
    ],
    responses: {
      "200": {
        description: "OK",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ServersDocument" } },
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

/** `GET /v1/servers/{id}`: Get a server. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getServer"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: serversDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, serverPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const result = await getServer(context.value, path.value.id);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
