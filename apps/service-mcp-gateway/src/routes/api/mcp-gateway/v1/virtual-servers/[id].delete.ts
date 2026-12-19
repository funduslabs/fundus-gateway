import { readValidatedHeaders, readValidatedPath, toHttpError } from "@fundusstack/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../http/middlewares/authenticatedOperation.ts";
import { operationResponses } from "../../../../../http/middlewares/operationResponses.ts";
import { readRequestContext } from "../../../../../http/readRequestContext.ts";
import { ifMatchHeadersSchema } from "../../../../../modules/servers/schemas/ifMatchHeadersSchema.ts";
import { deleteVirtualServer } from "../../../../../modules/virtualServers/services/deleteVirtualServer.ts";
import { virtualServerPathSchema } from "../../../../../modules/virtualServers/schemas/virtualServerPathSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "deleteVirtualServer",
    tags: ["virtual-servers"],
    summary: "Delete a virtual server",
    description:
      "Deletes a virtual server and its selection of tools; the servers, their tools and the grants on them stay. Its MCP URL answers `404` until another virtual server takes the slug. Needs `mcp-gateway.manage_servers`; a virtual server that is missing, of another tenant or not manageable is `404`. Emits `mcp-gateway.virtual_server.deleted`.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [{ $ref: "#/components/parameters/Id" }, { $ref: "#/components/parameters/IfMatch" }],
    responses: {
      "204": { $ref: "#/components/responses/NoContent" },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "404": { $ref: "#/components/responses/NotFound" },
      "412": { $ref: "#/components/responses/PreconditionFailed" },
      "428": { $ref: "#/components/responses/PreconditionRequired" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.manage_servers",
    "x-fundus-events": ["mcp-gateway.virtual_server.deleted"],
  },
});

/** `DELETE /v1/virtual-servers/{id}`: Delete a virtual server. */
export default defineHandler({
  middleware: [...authenticatedOperation("deleteVirtualServer"), operationResponses({ "204": {} })],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, virtualServerPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const headers = readValidatedHeaders(event, ifMatchHeadersSchema);
    if (!headers.isOk) throw toHttpError(headers.error);
    const result = await deleteVirtualServer(context.value, {
      virtualServerId: path.value.id,
      ifMatch: headers.value["if-match"],
    });
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
