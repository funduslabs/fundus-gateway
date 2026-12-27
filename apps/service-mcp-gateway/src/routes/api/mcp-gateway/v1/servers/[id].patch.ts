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
import { serverPathSchema } from "../../../../../modules/servers/schemas/serverPathSchema.ts";
import { serversDocumentSchema } from "../../../../../modules/servers/schemas/serversDocumentSchema.ts";
import { serversUpdateDocumentSchema } from "../../../../../modules/servers/schemas/serversUpdateDocumentSchema.ts";
import { updateServer } from "../../../../../modules/servers/services/updateServer.ts";

defineRouteMeta({
  openAPI: {
    operationId: "updateServer",
    tags: ["servers"],
    summary: "Update a server",
    description:
      "Changes the name, description, owner or URL of a server, blocks and unblocks it, or switches its observe mode. Needs `mcp-gateway.use` (`403`), and by attribute: `mcp_gateway/server#manage`; a server that is missing, of another tenant or not manageable is `404`. A new URL is a new definition: the tools are discovered again at it first (`422` as at registration), the server goes back to `pending_approval` (or `discovery_pending`) whatever its status, its credential configuration is removed, since it was meant for the old URL (`mcp-gateway.server.credentials_changed`), an open approval request is withdrawn and a new one opened, and the stored tools follow the new list by name, keeping the id and exposed name of every tool listed again. In a demo the URL cannot be changed (`403` `feature_off_in_demo`), everything else can. Emits `mcp-gateway.server.updated` with the names of the changed attributes; nothing when nothing changed. `status` alone blocks an approved server (`blocked`, `mcp-gateway.server.blocked`) or unblocks a blocked one (`approved`, `mcp-gateway.server.unblocked`); it needs `mcp_gateway/server#approve` instead, and any other transition is `409` `server_status_transition_forbidden`. `isObserved` alone switches observe mode on (`true`) or off (`false`) in any status: calls without `mcp_gateway/tool#call` go through and are recorded as would-be denials, while approval and every kill switch stay enforced. It needs `mcp_gateway/server#approve` too, writes `server#observed` in SpiceDB and emits `mcp-gateway.server.observe_mode_changed`; switching it off enforces the next call at once. The current value changes nothing.",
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
        "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ServersUpdateDocument" } },
      },
    },
    responses: {
      "200": {
        description: "OK",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ServersDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": {
        description:
          "The caller lacks `mcp-gateway.use` (`code`: `permission_missing`), or the organization is a demo, where the URL of a server stays as it is (`feature_off_in_demo`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "404": { $ref: "#/components/responses/NotFound" },
      "409": {
        description:
          "The server's status does not allow the requested status (`code`: `server_status_transition_forbidden`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "412": { $ref: "#/components/responses/PreconditionFailed" },
      "422": {
        description:
          "The document names another server (`code`: `validation_failed`), the gateway may not call the new URL (`server_url_refused`), or the server at it did not list its tools (`discovery_failed`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "428": { $ref: "#/components/responses/PreconditionRequired" },
      "503": {
        description:
          "The platform does not say whether the organization is a demo (`code`: `demo_mode_unknown`), so nothing was called or stored; try again, after `Retry-After` when it is there.",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.use",
    "x-fundus-events": [
      "mcp-gateway.server.updated",
      "mcp-gateway.server.credentials_changed",
      "mcp-gateway.server.blocked",
      "mcp-gateway.server.unblocked",
      "mcp-gateway.server.observe_mode_changed",
    ],
  },
});

/** `PATCH /v1/servers/{id}`: Update a server. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("updateServer"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: serversDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, serverPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const headers = readValidatedHeaders(event, ifMatchHeadersSchema);
    if (!headers.isOk) throw toHttpError(headers.error);
    const document = await readValidatedRequestBody(event, {
      contentType: JSON_API_MEDIA_TYPE,
      schema: serversUpdateDocumentSchema,
    });
    if (!document.isOk) throw toHttpError(document.error);
    const result = await updateServer(context.value, {
      serverId: path.value.id,
      ifMatch: headers.value["if-match"],
      document: document.value,
    });
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
