import {
  JSON_API_MEDIA_TYPE,
  readValidatedHeaders,
  readValidatedPath,
  readValidatedRequestBody,
  toHttpError,
} from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../../services/readRequestContext.ts";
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
      "Sets or removes the platform secret (`secret://<folder>/<NAME>`) of a `secret_reference` server and how its value is sent upstream: `Authorization: Bearer <value>` or the value in a named header. The whole configuration is given each time; `reference: null` removes it. In a demo a configuration can be removed, not stored (`403` `feature_off_in_demo`). The gateway binds the secret to the server at the platform for the caller, who needs the right `use` on it (`403`), and ends the binding once the server no longer needs it. It resolves the secret for upstream requests, keeps the value in memory for a short time only and never stores, logs or answers it. A new reference must resolve now for the tenant (`422`). A server waiting for its credential (`discovery_pending` with `configure_credentials`) is discovered again with it first (`422` as at registration, also when the server refuses the credential) and then waits for approval (`pending_approval`) with a new approval request. The credential mode is set at registration, so no new approval is needed. Needs `mcp_gateway/server#manage`; a server that is missing, of another tenant or not manageable is `404`. Emits `mcp-gateway.server.credentials_changed`; nothing when nothing changed.",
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
      "403": {
        description:
          "The caller may see the secret but has no right to use it (`code`: `permission_missing`), or the organization is a demo, where nobody stores a credential (`feature_off_in_demo`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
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
          "The document names another server (`code`: `validation_failed`), the secret does not exist, the caller may not see it or it does not resolve (`credential_unavailable`), or the server waiting for the credential did not list its tools with it (`discovery_failed`, `server_url_refused`).",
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
    "x-fundus-permission": "mcp_gateway/server#manage",
    "x-fundus-events": ["mcp-gateway.server.credentials_changed"],
  },
});

/** `PATCH /v1/servers/{id}/credentials`: Configure the credential of a server. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("updateServerCredentials"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: serverCredentialsDocumentSchema, headers: ["ETag"] },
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
