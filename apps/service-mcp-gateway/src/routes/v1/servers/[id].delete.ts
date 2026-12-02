import { readValidatedHeaders, readValidatedPath } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../http/readRequestContext.ts";
import { ifMatchHeadersSchema, removeServer, serverPathSchema } from "../../../modules/servers/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "removeServer",
    tags: ["servers"],
    summary: "Remove a server",
    description:
      "Removes a server with its tools and every relationship of them in SpiceDB, grants and states included. Needs `mcp_gateway/server#manage`; a server that is missing, of another tenant or not manageable is `404`. Emits `mcp_gateway.server_removed`.",
    servers: [
      {
        url: "https://{tenantHost}/api/mcp-gateway",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [{ $ref: "#/components/parameters/Id" }, { $ref: "#/components/parameters/IfMatch" }],
    responses: {
      "204": { $ref: "#/components/responses/NoContent" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "404": { $ref: "#/components/responses/NotFound" },
      "412": { $ref: "#/components/responses/PreconditionFailed" },
      "428": { $ref: "#/components/responses/PreconditionRequired" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp_gateway.manage_servers (server#manage)",
    "x-fundus-events": ["mcp_gateway.server_removed"],
  },
});

/** `DELETE /v1/servers/{id}`: Remove a server. */
export default defineHandler({
  middleware: [...authenticatedOperation("removeServer"), operationResponses({ "204": {} })],
  handler: async (event) => {
    const path = await readValidatedPath(event, serverPathSchema);
    const headers = readValidatedHeaders(event, ifMatchHeadersSchema);
    return removeServer(readRequestContext(event), { serverId: path.id, ifMatch: headers["if-match"] });
  },
});
