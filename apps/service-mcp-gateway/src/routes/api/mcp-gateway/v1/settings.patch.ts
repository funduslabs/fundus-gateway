import {
  JSON_API_MEDIA_TYPE,
  readValidatedHeaders,
  readValidatedRequestBody,
  toHttpError,
} from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { settingsDocumentSchema } from "../../../../modules/settings/schemas/settingsDocumentSchema.ts";
import { settingsUpdateDocumentSchema } from "../../../../modules/settings/schemas/settingsUpdateDocumentSchema.ts";
import { updateSettings } from "../../../../modules/settings/services/updateSettings.ts";
import { ifMatchHeadersSchema } from "../../../../modules/servers/schemas/ifMatchHeadersSchema.ts";
import { authenticatedOperation } from "../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../services/readRequestContext.ts";

defineRouteMeta({
  openAPI: {
    operationId: "updateSettings",
    tags: ["settings"],
    summary: "Change the gateway settings",
    description:
      "Changes the settings of the tenant's gateway. Needs `mcp-gateway.manage_settings` (`403`); `mcp-gateway.approve_servers` does not include it. With `isSecondApproverRequired`, nobody approves their own server: an approval request opened from then on follows the policy `four_eyes`, and the principal that registered the server or last set its URL can neither approve nor reject it, a later change of its tools included. Open requests keep the policy they were opened with. Kill switches are not affected. A change is recorded with who, when, the old and the new value (`GET /v1/setting-changes`) and emits `mcp-gateway.settings.changed`; nothing when nothing changed.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [{ $ref: "#/components/parameters/IfMatch" }],
    requestBody: {
      required: true,
      content: {
        "application/vnd.api+json": { schema: { $ref: "#/components/schemas/SettingsUpdateDocument" } },
      },
    },
    responses: {
      "200": {
        description: "OK",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/SettingsDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
      "404": { $ref: "#/components/responses/NotFound" },
      "412": { $ref: "#/components/responses/PreconditionFailed" },
      "422": {
        description: "The document names another tenant's settings (`code`: `validation_failed`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "428": { $ref: "#/components/responses/PreconditionRequired" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.manage_settings",
    "x-fundus-events": ["mcp-gateway.settings.changed"],
  },
});

/** `PATCH /v1/settings`: Change the gateway settings. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("updateSettings"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: settingsDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const headers = readValidatedHeaders(event, ifMatchHeadersSchema);
    if (!headers.isOk) throw toHttpError(headers.error);
    const document = await readValidatedRequestBody(event, {
      contentType: JSON_API_MEDIA_TYPE,
      schema: settingsUpdateDocumentSchema,
    });
    if (!document.isOk) throw toHttpError(document.error);
    const result = await updateSettings(context.value, {
      ifMatch: headers.value["if-match"],
      document: document.value,
    });
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
