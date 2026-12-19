import {
  jsonApiMediaType,
  readValidatedHeaders,
  readValidatedPath,
  readValidatedRequestBody,
  toHttpError,
} from "@fundusstack/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../../http/middlewares/authenticatedOperation.ts";
import { operationResponses } from "../../../../../../http/middlewares/operationResponses.ts";
import { readRequestContext } from "../../../../../../http/readRequestContext.ts";
import { ifMatchHeadersSchema } from "../../../../../../modules/servers/schemas/ifMatchHeadersSchema.ts";
import { serverCredentialsDocumentSchema } from "../../../../../../modules/servers/schemas/serverCredentialsDocumentSchema.ts";
import { serverCredentialsUpdateDocumentSchema } from "../../../../../../modules/servers/schemas/serverCredentialsUpdateDocumentSchema.ts";
import { serverPathSchema } from "../../../../../../modules/servers/schemas/serverPathSchema.ts";
import { updateServerCredentials } from "../../../../../../modules/servers/services/updateServerCredentials.ts";

defineRouteMeta({
  openAPI: {
    operationId: "updateServerCredentials",
    tags: ["servers"],
    summary: "Configure the credential of a server",
    description:
      "Sets or removes the secret reference of a `secret_reference` or `dynamic_secret` server, or the secret of a `stored_secret` server, and how the credential is sent upstream: `Authorization: Bearer <value>` or the value in a named header. The whole configuration is given each time; `reference: null` or `secret: null` removes it. A reference is resolved with the secret providers of the gateway's configuration for every upstream request; the value is never stored, logged or answered. A new reference must resolve now for the tenant (`422`). A secret is written only: the gateway encrypts it with the data key of the tenant (envelope encryption with the master key of `keyManagement`), bound to the server and its URL, decrypts it for each upstream request and never answers, logs or emits it; a changed URL removes it. A server waiting for its credential (`discovery_pending` with `configure_credentials`) is discovered again with it first (`422` as at registration, also when the server refuses the credential) and then waits for approval (`pending_approval`) with a new approval request. The credential mode is set at registration and does not change here, so no new approval is needed. Needs `mcp_gateway/server#manage`; a server that is missing, of another tenant or not manageable is `404`. Emits `mcp-gateway.server.credentials_changed`; nothing when nothing changed.",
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
          "The server's credential mode has no credential of this kind to configure (`code`: `credentials_not_configurable`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "412": { $ref: "#/components/responses/PreconditionFailed" },
      "422": {
        description:
          "The document names another server (`code`: `validation_failed`), no secret provider resolves the reference's scheme or a dynamic secret is not in Vault (`secret_provider_missing`), with Vault configured a `dynamic_secret` names no dynamic mount or a `secret_reference` names one (`secret_kind_mismatch`), the reference does not resolve or the secret does not decrypt (`credential_unavailable`, `details.reason` names the provider's code), or the server waiting for the credential did not list its tools with it (`discovery_failed`, `server_url_refused`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "428": { $ref: "#/components/responses/PreconditionRequired" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp_gateway/server#manage",
    "x-fundus-events": ["mcp-gateway.server.credentials_changed"],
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
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, serverPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const headers = readValidatedHeaders(event, ifMatchHeadersSchema);
    if (!headers.isOk) throw toHttpError(headers.error);
    const document = await readValidatedRequestBody(event, {
      contentType: jsonApiMediaType,
      schema: serverCredentialsUpdateDocumentSchema,
    });
    if (!document.isOk) throw toHttpError(document.error);
    const result = await updateServerCredentials(context.value, {
      serverId: path.value.id,
      ifMatch: headers.value["if-match"],
      document: document.value,
    });
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
