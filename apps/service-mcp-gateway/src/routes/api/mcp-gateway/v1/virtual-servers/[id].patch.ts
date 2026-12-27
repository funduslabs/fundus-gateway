import {
  JSON_API_MEDIA_TYPE,
  readValidatedHeaders,
  readValidatedPath,
  readValidatedRequestBody,
  toHttpError,
} from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { ifMatchHeadersSchema } from "../../../../../modules/servers/schemas/ifMatchHeadersSchema.ts";
import { updateVirtualServer } from "../../../../../modules/virtualServers/services/updateVirtualServer.ts";
import { virtualServerPathSchema } from "../../../../../modules/virtualServers/schemas/virtualServerPathSchema.ts";
import { virtualServersDocumentSchema } from "../../../../../modules/virtualServers/schemas/virtualServersDocumentSchema.ts";
import { virtualServersUpdateDocumentSchema } from "../../../../../modules/virtualServers/schemas/virtualServersUpdateDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "updateVirtualServer",
    tags: ["virtual-servers"],
    summary: "Update a virtual server",
    description:
      "Changes the name, description or selected tools of a virtual server; `tools` replaces the selection. A tool not selected yet follows the rules of `createVirtualServer`; a tool selected already may stay although its server is blocked or removed. The slug is immutable. Needs `mcp-gateway.manage_servers`; a virtual server that is missing, of another tenant or not manageable is `404`. Emits `mcp-gateway.virtual_server.updated` with the names of the changed attributes; nothing when nothing changed.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [{ $ref: "#/components/parameters/Id" }, { $ref: "#/components/parameters/IfMatch" }],
    requestBody: {
      required: true,
      content: {
        "application/vnd.api+json": { schema: { $ref: "#/components/schemas/VirtualServersUpdateDocument" } },
      },
    },
    responses: {
      "200": {
        description: "OK",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/VirtualServersDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "404": { $ref: "#/components/responses/NotFound" },
      "409": {
        description:
          "A tool added has the exposed name of a tool selected already (`code`: `exposed_name_taken`), such as one of a removed server whose successor has the same prefix.",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "412": { $ref: "#/components/responses/PreconditionFailed" },
      "422": {
        description:
          "The document names another virtual server (`code`: `validation_failed`), or a tool added does not exist in the tenant or its server is not approved (`tool_not_selectable`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "428": { $ref: "#/components/responses/PreconditionRequired" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.manage_servers",
    "x-fundus-events": ["mcp-gateway.virtual_server.updated"],
  },
});

/** `PATCH /v1/virtual-servers/{id}`: Update a virtual server. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("updateVirtualServer"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: virtualServersDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, virtualServerPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const headers = readValidatedHeaders(event, ifMatchHeadersSchema);
    if (!headers.isOk) throw toHttpError(headers.error);
    const document = await readValidatedRequestBody(event, {
      contentType: JSON_API_MEDIA_TYPE,
      schema: virtualServersUpdateDocumentSchema,
    });
    if (!document.isOk) throw toHttpError(document.error);
    const result = await updateVirtualServer(context.value, {
      virtualServerId: path.value.id,
      ifMatch: headers.value["if-match"],
      document: document.value,
    });
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
