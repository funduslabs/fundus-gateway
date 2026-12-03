import {
  jsonApiMediaType,
  readValidatedHeaders,
  readValidatedPath,
  readValidatedRequestBody,
} from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../http/readRequestContext.ts";
import {
  ifMatchHeadersSchema,
  serverPathSchema,
  serversDocumentSchema,
  serversUpdateDocumentSchema,
  updateServer,
} from "../../../modules/servers/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "updateServer",
    tags: ["servers"],
    summary: "Update a server",
    description:
      "Changes the name, description, owner or URL of a server, blocks and unblocks it, or switches its observe mode. Needs `mcp_gateway/server#manage`; a server that is missing, of another tenant or not manageable is `404`. A new URL is a new definition: the tools are discovered again at it first (`422` as at registration), the server goes back to `pending_approval` (or `discovery_pending`) whatever its status, its credential configuration is removed, since it was meant for the old URL (`mcp_gateway.server_credentials_changed`), an open approval request is withdrawn and a new one opened, and the stored tools follow the new list by name, keeping the id and exposed name of every tool listed again. Emits `mcp_gateway.server_updated` with the names of the changed attributes; nothing when nothing changed. `status` alone blocks an approved server (`blocked`, `mcp_gateway.server_blocked`) or unblocks a blocked one (`approved`, `mcp_gateway.server_unblocked`); it needs `mcp_gateway/server#approve` instead, and any other transition is `409` `server_status_transition_forbidden`. `observed` alone switches observe mode on (`true`) or off (`false`) in any status (ADR 0001 §7, ADR 0026 §1): calls without `mcp_gateway/tool#call` go through and are recorded as would-be denials, while approval and every kill switch stay enforced. It needs `mcp_gateway/server#approve` too, writes `server#observed` in SpiceDB and emits `mcp_gateway.server_observe_mode_changed`; switching it off enforces the next call at once. The current value changes nothing.",
    servers: [
      {
        url: "https://{tenantHost}/api/mcp-gateway",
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
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission":
      "mcp_gateway.manage_servers (server#manage); status, observed: mcp_gateway.approve_servers (server#approve)",
    "x-fundus-events": [
      "mcp_gateway.server_updated",
      "mcp_gateway.server_credentials_changed",
      "mcp_gateway.server_blocked",
      "mcp_gateway.server_unblocked",
      "mcp_gateway.server_observe_mode_changed",
    ],
  },
});

/** `PATCH /v1/servers/{id}`: Update a server. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("updateServer"),
    operationResponses({
      "200": { contentType: jsonApiMediaType, schema: serversDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const path = await readValidatedPath(event, serverPathSchema);
    const headers = readValidatedHeaders(event, ifMatchHeadersSchema);
    const document = await readValidatedRequestBody(event, {
      contentType: jsonApiMediaType,
      schema: serversUpdateDocumentSchema,
    });
    return updateServer(readRequestContext(event), {
      serverId: path.id,
      ifMatch: headers["if-match"],
      document,
    });
  },
});
