import {
  JSON_API_MEDIA_TYPE,
  readValidatedPath,
  readValidatedQuery,
  toHttpError,
} from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../../services/readRequestContext.ts";
import { getToolPermissionCheck } from "../../../../../../modules/permissions/services/getToolPermissionCheck.ts";
import { getToolPermissionCheckQuerySchema } from "../../../../../../modules/permissions/schemas/getToolPermissionCheckQuerySchema.ts";
import { toolPathSchema } from "../../../../../../modules/permissions/schemas/toolPathSchema.ts";
import { toolPermissionChecksDocumentSchema } from "../../../../../../modules/permissions/schemas/toolPermissionChecksDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getToolPermissionCheck",
    tags: ["permissions"],
    summary: "Check whether a person may call a tool",
    description:
      "Whether a user or service account may call the tool now, and if not, why: `isAllowed` is what the gateway enforces for a `tools/call` (`tool#call`, or `tool#admit` while the tool's server is in observe mode in PostgreSQL too), `canCall` whether the call is granted and available (`tool#call`), `isGranted` whether they hold a grant on the tool or its server directly or through a team, `isAvailable` whether the tool is approved, its listed definition is its pinned one (PostgreSQL decides first) and neither it nor its server is stopped, and `isAdmitted` whether they may use the gateway and are not stopped. Fully consistent: a grant or revocation shows on the next check. Needs `mcp-gateway.manage_servers`; without it the caller is refused with `403` before anything is looked up, and a tool that is missing or of another tenant is `404`. A subject outside the organization is allowed nothing.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[tool-permission-checks]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `tool-permission-checks` to return; the others are left out.",
      },
      { $ref: "#/components/parameters/Id" },
      {
        name: "subjectType",
        in: "query",
        required: true,
        schema: { type: "string", enum: ["user", "service_account"] },
        description: "Whether the subject is a user or a service account.",
      },
      {
        name: "subjectId",
        in: "query",
        required: true,
        schema: { type: "string", format: "uuid" },
        description: "The user or service account.",
      },
    ],
    responses: {
      "200": {
        description: "OK",
        content: {
          "application/vnd.api+json": {
            schema: { $ref: "#/components/schemas/ToolPermissionChecksDocument" },
          },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
      "404": { $ref: "#/components/responses/NotFound" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.manage_servers",
    "x-fundus-events": [],
  },
});

/** `GET /v1/tools/{id}/permission-check`: Check whether a person may call a tool. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getToolPermissionCheck"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: toolPermissionChecksDocumentSchema },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, toolPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const query = await readValidatedQuery(event, { schema: getToolPermissionCheckQuerySchema });
    if (!query.isOk) throw toHttpError(query.error);
    const result = await getToolPermissionCheck(context.value, {
      toolId: path.value.id,
      query: query.value,
    });
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
