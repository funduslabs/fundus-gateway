import { JSON_API_MEDIA_TYPE, readValidatedQuery, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { listSettingChangesQuerySchema } from "../../../../../modules/settings/schemas/listSettingChangesQuerySchema.ts";
import { settingChangesListDocumentSchema } from "../../../../../modules/settings/schemas/settingChangesListDocumentSchema.ts";
import { listSettingChanges } from "../../../../../modules/settings/services/listSettingChanges.ts";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";

defineRouteMeta({
  openAPI: {
    operationId: "listSettingChanges",
    tags: ["settings"],
    summary: "List the changes of the gateway settings",
    description:
      "Every change of the gateway settings, with who changed it, when, and the old and the new value. Administrators appear by id, not by pseudonym. Needs `mcp-gateway.use` and `mcp-gateway.manage_settings` or `mcp-gateway.read_audit` (`403`). Entries can be neither changed nor deleted; they go with the tenant. Default order: newest first.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[setting-changes]",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated attributes of `setting-changes` to return; the others are left out.",
      },
      { $ref: "#/components/parameters/PageSize" },
      { $ref: "#/components/parameters/PageAfter" },
      { $ref: "#/components/parameters/PageBefore" },
      {
        name: "sort",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated, `-` for descending. Fields: `changedAt`.",
      },
    ],
    responses: {
      "200": {
        description: "OK",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/SettingChangesListDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.use",
    "x-fundus-events": [],
  },
});

/** `GET /v1/setting-changes`: List the changes of the gateway settings. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("listSettingChanges"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: settingChangesListDocumentSchema },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const query = await readValidatedQuery(event, { schema: listSettingChangesQuerySchema });
    if (!query.isOk) throw toHttpError(query.error);
    const result = await listSettingChanges(context.value, query.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
