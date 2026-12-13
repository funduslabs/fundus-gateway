import { jsonApiMediaType, readValidatedPath, readValidatedQuery } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../../http/readRequestContext.ts";
import {
  listServerTools,
  listServerToolsQuerySchema,
  serverPathSchema,
  toolsListDocumentSchema,
} from "../../../../modules/servers/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "listServerTools",
    tags: ["tools"],
    summary: "List the tools of a server",
    description:
      "The tools of a server as its last discovery or definition check found them: each definition as the server listed it (name, title, description, input and output schema, annotations), the name clients see and its pin (ADR 0013): `status` (`pending_approval`, `approved`, `changed` while a new definition waits for re-approval, `rejected`), the hash of the listed definition and of the approved one. Only an `approved` tool is served. Readable with any console permission; without one the caller is refused with `403` before anything is looked up, and a server that is missing or of another tenant is `404`. Default order: by name.",
    servers: [
      {
        url: "https://{tenantHost}/api/mcp-gateway",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      { $ref: "#/components/parameters/Id" },
      { $ref: "#/components/parameters/PageSize" },
      { $ref: "#/components/parameters/PageAfter" },
      { $ref: "#/components/parameters/PageBefore" },
      {
        name: "sort",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated, `-` for descending. Fields: `name`.",
      },
    ],
    responses: {
      "200": {
        description: "OK",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ToolsListDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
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

/** `GET /v1/servers/{id}/tools`: List the tools of a server. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("listServerTools"),
    operationResponses({ "200": { contentType: jsonApiMediaType, schema: toolsListDocumentSchema } }),
  ],
  handler: async (event) => {
    const path = await readValidatedPath(event, serverPathSchema);
    const query = await readValidatedQuery(event, { schema: listServerToolsQuerySchema });
    return listServerTools(readRequestContext(event), { serverId: path.id, query });
  },
});
