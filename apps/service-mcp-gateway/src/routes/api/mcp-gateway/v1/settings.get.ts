import { JSON_API_MEDIA_TYPE, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { settingsDocumentSchema } from "../../../../modules/settings/schemas/settingsDocumentSchema.ts";
import { getSettings } from "../../../../modules/settings/services/getSettings.ts";
import { authenticatedOperation } from "../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../services/readRequestContext.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getSettings",
    tags: ["settings"],
    summary: "Get the gateway settings",
    description:
      "The settings of the tenant's gateway, whose id is the tenant id. Needs `mcp-gateway.use` and `mcp-gateway.manage_settings` or `mcp-gateway.read_audit` (`403`). `meta.serverApprovers` says whether no, one or several active people may approve servers: with `one`, that person's own servers wait for good while `isSecondApproverRequired` is on. It names nobody and is `unknown` when the caller may not read the platform's directory.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[settings]",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated attributes of `settings` to return; the others are left out.",
      },
    ],
    responses: {
      "200": {
        description: "OK",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/SettingsDocument" } },
        },
      },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
      "404": { $ref: "#/components/responses/NotFound" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.use",
    "x-fundus-events": [],
  },
});

/** `GET /v1/settings`: Get the gateway settings. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getSettings"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: settingsDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const result = await getSettings(context.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
