import { JSON_API_MEDIA_TYPE, readValidatedPath, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { getVirtualServer } from "../../../../../modules/virtualServers/services/getVirtualServer.ts";
import { virtualServerPathSchema } from "../../../../../modules/virtualServers/schemas/virtualServerPathSchema.ts";
import { virtualServersDocumentSchema } from "../../../../../modules/virtualServers/schemas/virtualServersDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getVirtualServer",
    tags: ["virtual-servers"],
    summary: "Get a virtual server",
    description:
      "One virtual server with its tools and its strong `ETag`, which `updateVirtualServer` and `deleteVirtualServer` need. Readable with `mcp-gateway.manage_servers`; without it the caller is refused with `403` before anything is looked up, and a virtual server that is missing or of another tenant is `404`.",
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
      { $ref: "#/components/parameters/Id" },
    ],
    responses: {
      "200": {
        description: "OK",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/VirtualServersDocument" } },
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

/** `GET /v1/virtual-servers/{id}`: Get a virtual server. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getVirtualServer"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: virtualServersDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, virtualServerPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const result = await getVirtualServer(context.value, path.value.id);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
