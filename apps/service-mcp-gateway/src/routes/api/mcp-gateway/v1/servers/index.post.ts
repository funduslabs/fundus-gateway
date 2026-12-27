import { JSON_API_MEDIA_TYPE, readValidatedRequestBody, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { idempotency } from "../../../../../services/idempotency.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { createServer } from "../../../../../modules/servers/services/createServer.ts";
import { serversCreateDocumentSchema } from "../../../../../modules/servers/schemas/serversCreateDocumentSchema.ts";
import { serversDocumentSchema } from "../../../../../modules/servers/schemas/serversDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "createServer",
    tags: ["servers"],
    summary: "Register a remote MCP server",
    description:
      "Registers a remote MCP server (Streamable HTTP; MCP 2026-07-28, or 2025-03-26 to 2025-11-25 after an `initialize` handshake when the server does not speak 2026-07-28) and discovers its tools: the gateway lists them through its upstream client, with the address checks of upstream requests, and stores a snapshot of every definition. The discovery runs before anything is stored and without a credential, since credentials are configured later: a server that lists its tools is `pending_approval`; one that answers `401` while its `credentialMode` is not `none` is `discovery_pending`, and `discoveryNextStep` says what lets the discovery run (`connect_account` for `oauth_per_person`, `configure_credentials` otherwise). A URL the gateway may not call is a `422` `server_url_refused`; a server that does not list its tools, or wants a credential with `credentialMode` `none`, is a `422` `discovery_failed` and is not registered. In a demo nobody registers a server (`403` `feature_off_in_demo`), by URL or from a template, and the server is not called. The tenant's gateway must be provisioned first (`409` `gateway_not_provisioned`), and the prefix is unique in the tenant (`409` `server_prefix_taken`). A discovered server gets an approval request (`listApprovals`) and nothing of it is available before an approver approves it; when the caller holds `mcp-gateway.approve_servers` too and no tool definition holds a suspicious passage (`findings` of the approval) and the tenant does not ask for a second person (`isSecondApproverRequired` of `/v1/settings`), the request is approved on registration, the server is `approved` and `mcp-gateway.server.approved` says that requester and approver are the same principal.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [{ $ref: "#/components/parameters/IdempotencyKey" }],
    requestBody: {
      required: true,
      content: {
        "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ServersCreateDocument" } },
      },
    },
    responses: {
      "201": {
        description: "Registered",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ServersDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": {
        description:
          "The caller lacks `mcp-gateway.manage_servers` (`code`: `permission_missing`), or the organization is a demo, where nobody connects an own server (`feature_off_in_demo`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "409": {
        description:
          "The tenant's gateway is not provisioned (`code`: `gateway_not_provisioned`), or another server of the tenant has the prefix (`server_prefix_taken`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "422": {
        description:
          "The gateway may not call the URL (`code`: `server_url_refused`), or the server did not list its tools (`discovery_failed`); `detail` names the upstream client's code.",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "503": {
        description:
          "The platform does not say whether the organization is a demo (`code`: `demo_mode_unknown`), so nothing was called or stored; try again, after `Retry-After` when it is there.",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.manage_servers",
    "x-fundus-events": ["mcp-gateway.server.registered", "mcp-gateway.server.approved"],
  },
});

/** `POST /v1/servers`: Register a remote MCP server. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("createServer"),
    idempotency(),
    operationResponses({
      "201": { contentType: JSON_API_MEDIA_TYPE, schema: serversDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const document = await readValidatedRequestBody(event, {
      contentType: JSON_API_MEDIA_TYPE,
      schema: serversCreateDocumentSchema,
    });
    if (!document.isOk) throw toHttpError(document.error);
    const result = await createServer(context.value, document.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
