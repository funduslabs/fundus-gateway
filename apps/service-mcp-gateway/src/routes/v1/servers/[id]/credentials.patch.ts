import {
  jsonApiMediaType,
  readValidatedHeaders,
  readValidatedPath,
  readValidatedRequestBody,
} from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../../http/readRequestContext.ts";
import {
  ifMatchHeadersSchema,
  serverCredentialsDocumentSchema,
  serverCredentialsUpdateDocumentSchema,
  serverPathSchema,
  updateServerCredentials,
} from "../../../../modules/servers/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "updateServerCredentials",
    tags: ["servers"],
    summary: "Configure the credential of a server",
    description:
      "Sets or removes the secret reference of a `secret_reference` or `dynamic_secret` server and how the resolved credential is sent upstream (ADR 0019): `Authorization: Bearer <value>` or the value in a named header. The whole configuration is given each time; `reference: null` removes it. A reference, never a value: the gateway resolves it with the secret providers of its configuration for every upstream request and never stores, logs or answers the value. A new reference must resolve now for the tenant (`422`). A server waiting for its credential (`discovery_pending` with `configure_credentials`) is discovered again with it first (`422` as at registration, also when the server refuses the credential) and then waits for approval (`pending_approval`) with a new approval request. The credential mode is set at registration and does not change here, so no new approval is needed. Needs `mcp_gateway/server#manage`; a server that is missing, of another tenant or not manageable is `404`. Emits `mcp_gateway.server_credentials_changed`; nothing when nothing changed.",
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
        "application/vnd.api+json": {
          schema: { $ref: "#/components/schemas/ServerCredentialsUpdateDocument" },
        },
      },
    },
    responses: {
      "200": {
        description: "OK",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ServerCredentialsDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "404": { $ref: "#/components/responses/NotFound" },
      "409": {
        description:
          "The server's credential mode has no secret reference to configure (`code`: `credentials_not_configurable`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "412": { $ref: "#/components/responses/PreconditionFailed" },
      "422": {
        description:
          "The document names another server (`code`: `validation_failed`), no secret provider resolves the reference's scheme or a dynamic secret is not in Vault (`secret_provider_missing`), with Vault configured a `dynamic_secret` names no dynamic mount or a `secret_reference` names one (`secret_kind_mismatch`), the reference does not resolve (`credential_unavailable`, `details.reason` names the provider's code), or the server waiting for the credential did not list its tools with it (`discovery_failed`, `server_url_refused`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "428": { $ref: "#/components/responses/PreconditionRequired" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp_gateway.manage_servers (server#manage)",
    "x-fundus-events": ["mcp_gateway.server_credentials_changed"],
  },
});

/** `PATCH /v1/servers/{id}/credentials`: Configure the credential of a server. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("updateServerCredentials"),
    operationResponses({
      "200": { contentType: jsonApiMediaType, schema: serverCredentialsDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const path = await readValidatedPath(event, serverPathSchema);
    const headers = readValidatedHeaders(event, ifMatchHeadersSchema);
    const document = await readValidatedRequestBody(event, {
      contentType: jsonApiMediaType,
      schema: serverCredentialsUpdateDocumentSchema,
    });
    return updateServerCredentials(readRequestContext(event), {
      serverId: path.id,
      ifMatch: headers["if-match"],
      document,
    });
  },
});
