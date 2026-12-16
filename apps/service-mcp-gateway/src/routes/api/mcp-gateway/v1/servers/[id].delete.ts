import { readValidatedHeaders, readValidatedPath } from "@fundusstack/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../../../http/readRequestContext.ts";
import {
  ifMatchHeadersSchema,
  deleteServer,
  serverPathSchema,
} from "../../../../../modules/servers/index.ts";
import { orHttpError } from "../../../../../http/orHttpError.ts";

defineRouteMeta({
  openAPI: {
    operationId: "deleteServer",
    tags: ["servers"],
    summary: "Remove a server",
    description:
      "Removes a server with its tools and every relationship of them in SpiceDB, grants and states included. Needs `mcp_gateway/server#manage`; a server that is missing, of another tenant or not manageable is `404`. Emits `mcp-gateway.server.removed`.",
    servers: [
      {
        url: "https://{tenantHost}",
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
    "x-fundus-permission": "mcp_gateway/server#manage",
    "x-fundus-events": ["mcp-gateway.server.removed"],
  },
});

/** `DELETE /v1/servers/{id}`: Remove a server. */
export default defineHandler({
  middleware: [...authenticatedOperation("deleteServer"), operationResponses({ "204": {} })],
  handler: async (event) => {
    const path = orHttpError(await readValidatedPath(event, serverPathSchema));
    const headers = orHttpError(readValidatedHeaders(event, ifMatchHeadersSchema));
    return deleteServer(readRequestContext(event), { serverId: path.id, ifMatch: headers["if-match"] });
  },
});
