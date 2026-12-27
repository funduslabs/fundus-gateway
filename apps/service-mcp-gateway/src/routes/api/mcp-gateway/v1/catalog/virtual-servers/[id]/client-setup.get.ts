import { JSON_API_MEDIA_TYPE, readValidatedPath, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../../../services/readRequestContext.ts";
import { catalogVirtualServerPathSchema } from "../../../../../../../modules/catalog/schemas/catalogVirtualServerPathSchema.ts";
import { clientSetupsDocumentSchema } from "../../../../../../../modules/catalog/schemas/clientSetupsDocumentSchema.ts";
import { getClientSetup } from "../../../../../../../modules/catalog/services/getClientSetup.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getClientSetup",
    tags: ["catalog"],
    summary: "Get the client setup of a virtual server",
    description:
      "How MCP clients connect to a virtual server of the catalog: its MCP URL at the tenant origin and, for Claude, Cursor, VS Code and any other client, a configuration, a command and an install link where the client has one. It holds no secret: a client finds the platform's authorization server through the `401` of the MCP URL, registers itself and signs the person in. Readable by every holder of `mcp-gateway.use` for every virtual server the catalog shows; any other is `404`.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[client-setups]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `client-setups` to return; the others are left out.",
      },
      { $ref: "#/components/parameters/Id" },
    ],
    responses: {
      "200": {
        description: "OK",
        headers: {
          ETag: { $ref: "#/components/headers/ETag" },
          "Cache-Control": { $ref: "#/components/headers/NoStore" },
        },
        content: {
          "application/vnd.api+json": {
            schema: { $ref: "#/components/schemas/ClientSetupsDocument" },
          },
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

/** `GET /v1/catalog/virtual-servers/{id}/client-setup`: Get the client setup of a virtual server. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getClientSetup"),
    operationResponses({
      "200": {
        contentType: JSON_API_MEDIA_TYPE,
        schema: clientSetupsDocumentSchema,
        headers: ["ETag", "Cache-Control"],
      },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, catalogVirtualServerPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const result = await getClientSetup(context.value, event.req.headers, path.value.id);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
