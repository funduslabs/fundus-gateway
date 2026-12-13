import { jsonApiMediaType, readValidatedPath } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../http/readRequestContext.ts";
import { getServer, serverPathSchema, serversDocumentSchema } from "../../../modules/servers/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getServer",
    tags: ["servers"],
    summary: "Get a server",
    description:
      "One registered server with its strong `ETag`, which `updateServer` and `removeServer` need. Readable with any console permission; without one the caller is refused with `403` before anything is looked up, and a server that is missing or of another tenant is `404`.",
    servers: [
      {
        url: "https://{tenantHost}/api/mcp-gateway",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [{ $ref: "#/components/parameters/Id" }],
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
    "x-fundus-permission":
      "mcp_gateway.manage_servers, mcp_gateway.approve_servers or mcp_gateway.use_kill_switch",
    "x-fundus-events": [],
  },
});

/** `GET /v1/servers/{id}`: Get a server. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getServer"),
    operationResponses({
      "200": { contentType: jsonApiMediaType, schema: serversDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const path = await readValidatedPath(event, serverPathSchema);
    return getServer(readRequestContext(event), path.id);
  },
});
