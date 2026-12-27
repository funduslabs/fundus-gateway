import { JSON_API_MEDIA_TYPE, readValidatedRequestBody, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { idempotency } from "../../../../../services/idempotency.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { createPermission } from "../../../../../modules/permissions/services/createPermission.ts";
import { permissionsCreateDocumentSchema } from "../../../../../modules/permissions/schemas/permissionsCreateDocumentSchema.ts";
import { permissionsDocumentSchema } from "../../../../../modules/permissions/schemas/permissionsDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "createPermission",
    tags: ["permissions"],
    summary: "Grant a permission",
    description:
      "Grants a user, service account or team access to a server or to one tool of it: a relationship in SpiceDB, shown as a resource. On a server, `access` is `tools` (every approved tool, also tools added later), `prompts`, `resources` or `sampling`; on a tool it is `tools`. A team grant reaches the team's members, with `shouldIncludeSubteams` those of its subteams too. Needs `mcp_gateway/server#manage` on the server; a server or tool that is missing, of another tenant or not manageable is `404`. The subject must belong to the organization (`422` `subject_not_found`); the same grant exists once (`409` `permission_exists`). The answer comes once SpiceDB has applied the grant and its ZedToken is stored, so the next check sees it; when SpiceDB cannot apply it now, the grant is stored and applied later, and the answer is `503` `relationships_not_applied`. A grant gives nothing on a tool or server that is not approved or is stopped.",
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
        "application/vnd.api+json": { schema: { $ref: "#/components/schemas/PermissionsCreateDocument" } },
      },
    },
    responses: {
      "201": {
        description: "Granted and in effect",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/PermissionsDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "404": { $ref: "#/components/responses/NotFound" },
      "409": {
        description:
          "The same access is granted to the same subject on the same object already (`code`: `permission_exists`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "422": {
        description:
          "The user, service account or team is no member of the organization (`code`: `subject_not_found`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "503": { $ref: "#/components/responses/RelationshipsNotApplied" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.manage_servers",
    "x-fundus-events": ["mcp-gateway.permission.granted"],
  },
});

/** `POST /v1/permissions`: Grant a permission. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("createPermission"),
    idempotency(),
    operationResponses({
      "201": { contentType: JSON_API_MEDIA_TYPE, schema: permissionsDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const document = await readValidatedRequestBody(event, {
      contentType: JSON_API_MEDIA_TYPE,
      schema: permissionsCreateDocumentSchema,
    });
    if (!document.isOk) throw toHttpError(document.error);
    const result = await createPermission(context.value, document.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
