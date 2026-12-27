import {
  JSON_API_MEDIA_TYPE,
  readValidatedPath,
  readValidatedQuery,
  toHttpError,
} from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../../services/readRequestContext.ts";
import { listServerTools } from "../../../../../../modules/servers/services/listServerTools.ts";
import { listServerToolsQuerySchema } from "../../../../../../modules/servers/schemas/listServerToolsQuerySchema.ts";
import { serverPathSchema } from "../../../../../../modules/servers/schemas/serverPathSchema.ts";
import { toolsListDocumentSchema } from "../../../../../../modules/servers/schemas/toolsListDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "listServerTools",
    tags: ["tools"],
    summary: "List the tools of a server",
    description:
      "The tools of a server as its last discovery or definition check found them: each definition as the server listed it (name, title, description, input and output schema, annotations), the name clients see and its pin: `status` (`pending_approval`, `approved`, `changed` while a new definition waits for re-approval, `rejected`), the hash of the listed definition and of the approved one. Only an `approved` tool is served. Needs `mcp-gateway.use` and, to read servers, any console permission as well; without them the caller is refused with `403` before anything is looked up, and a server that is missing or of another tenant is `404`. Default order: by name.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[tools]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `tools` to return; the others are left out.",
      },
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
    "x-fundus-permission": "mcp-gateway.use",
    "x-fundus-events": [],
  },
});

/** `GET /v1/servers/{id}/tools`: List the tools of a server. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("listServerTools"),
    operationResponses({ "200": { contentType: JSON_API_MEDIA_TYPE, schema: toolsListDocumentSchema } }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, serverPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const query = await readValidatedQuery(event, { schema: listServerToolsQuerySchema });
    if (!query.isOk) throw toHttpError(query.error);
    const result = await listServerTools(context.value, {
      serverId: path.value.id,
      query: query.value,
    });
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
