import { JSON_API_MEDIA_TYPE, readValidatedRequestBody, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { idempotency } from "../../../../../services/idempotency.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { connectionAuthorizationsCreateDocumentSchema } from "../../../../../modules/connections/schemas/connectionAuthorizationsCreateDocumentSchema.ts";
import { connectionAuthorizationsDocumentSchema } from "../../../../../modules/connections/schemas/connectionAuthorizationsDocumentSchema.ts";
import { createConnectionAuthorization } from "../../../../../modules/connections/services/createConnectionAuthorization.ts";

defineRouteMeta({
  openAPI: {
    operationId: "createConnectionAuthorization",
    tags: ["connections"],
    summary: "Start connecting your account to a target system",
    description:
      "Starts the caller's authorization at the target system of an `oauth_per_person` server: the answer's `authorizationUrl` is where the person's browser goes. The gateway finds the target's authorization server from the server's Protected Resource Metadata (or its configured issuer) and registers a client there (or uses the configured one), once per server and configuration. The authorization uses the code flow with PKCE and a `state` bound to the tenant, the person and the server, usable once until `expiresAt`. Its callback (`completeConnectionAuthorization`) stores the connection and returns to the console. Anyone with `mcp-gateway.use` connects to an `approved` server, and whoever registered a server to it in any status but `rejected`, so a server waiting for that person's connection (`connect_account`) can be discovered; any other server, one that is missing or of another tenant is `404`. Only users connect accounts (`403` for a service account), and nobody in a demo (`403` `feature_off_in_demo`); connections that exist go on working there. No event: the connection, once authorized, emits `mcp-gateway.connection.created`.",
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
        "application/vnd.api+json": {
          schema: { $ref: "#/components/schemas/ConnectionAuthorizationsCreateDocument" },
        },
      },
    },
    responses: {
      "201": {
        description: "Started",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": {
            schema: { $ref: "#/components/schemas/ConnectionAuthorizationsDocument" },
          },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": {
        description:
          "The caller lacks `mcp-gateway.use` or `mcp-gateway.connect_accounts` (`code`: `permission_missing`); only people hold `mcp-gateway.connect_accounts`, so a service account cannot authorize in a browser. Or the organization is a demo, where nobody connects an own account (`feature_off_in_demo`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "404": { $ref: "#/components/responses/NotFound" },
      "409": {
        description:
          "The server needs no personal connection (`code`: `connection_not_required`), the gateway cannot connect accounts: no key management (`keyManagement`) is configured or the tenant origin is not known (`connections_unavailable`), or the server's URL or OAuth configuration changed while its target was found (`server_changed`; start again).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "502": {
        description:
          "The target system cannot be used: no or malformed metadata (`code`: `oauth_discovery_failed`), no PKCE S256 or client registration (`oauth_target_unsupported`), a URL the gateway may not call (`oauth_url_forbidden`), an issuer other than the configured one (`oauth_discovery_failed`), or a refused registration (`oauth_target_rejected`, `oauth_client_invalid`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "503": {
        description:
          "The target's authorization server did not answer (`code`: `oauth_target_unavailable`), or the platform does not say whether the organization is a demo (`demo_mode_unknown`); try again, after `Retry-After` when it is there.",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.connect_accounts",
    "x-fundus-events": [],
  },
});

/** `POST /v1/connection-authorizations`: Start connecting your account to a target system. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("createConnectionAuthorization"),
    idempotency(),
    operationResponses({
      "201": {
        contentType: JSON_API_MEDIA_TYPE,
        schema: connectionAuthorizationsDocumentSchema,
        headers: ["ETag"],
      },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const document = await readValidatedRequestBody(event, {
      contentType: JSON_API_MEDIA_TYPE,
      schema: connectionAuthorizationsCreateDocumentSchema,
    });
    if (!document.isOk) throw toHttpError(document.error);
    const result = await createConnectionAuthorization(context.value, document.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
