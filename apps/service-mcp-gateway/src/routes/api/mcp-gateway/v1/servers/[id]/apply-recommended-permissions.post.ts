import {
  jsonApiMediaType,
  readValidatedHeaders,
  readValidatedPath,
  readValidatedRequestBody,
  toHttpError,
} from "@fundusstack/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../../http/middlewares/authenticatedOperation.ts";
import { exactIfMatch } from "../../../../../../http/middlewares/exactIfMatch.ts";
import { idempotency } from "../../../../../../http/middlewares/idempotency.ts";
import { operationResponses } from "../../../../../../http/middlewares/operationResponses.ts";
import { readRequestContext } from "../../../../../../http/readRequestContext.ts";
import { recordToolGrants } from "../../../../../../modules/permissions/services/recordToolGrants.ts";
import { applyRecommendedPermissions } from "../../../../../../modules/servers/services/applyRecommendedPermissions.ts";
import { ifMatchHeadersSchema } from "../../../../../../modules/servers/schemas/ifMatchHeadersSchema.ts";
import { recommendedPermissionApplicationsDocumentSchema } from "../../../../../../modules/servers/schemas/recommendedPermissionApplicationsDocumentSchema.ts";
import { serverPathSchema } from "../../../../../../modules/servers/schemas/serverPathSchema.ts";
import { serversDocumentSchema } from "../../../../../../modules/servers/schemas/serversDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "applyRecommendedPermissions",
    tags: ["templates"],
    summary: "Apply recommended permissions of a server",
    description:
      "Grants the recommended permissions of the server's template that the administrator accepts, as one confirmed action: for each accepted recommendation, `call` on each of its tools the server lists, to each user and team chosen for it. `If-Match` must be the exact `ETag` of `listRecommendedPermissions` (`*` is refused), so the confirmation refers to the recommendations the administrator saw; a changed server, catalog or tool list is a `412`. Every grantee must be a user or team of the organisation (`422` `grantee_unknown`), checked before anything is written; at most 500 grants, written atomically. The `everyone` audience is a hint: grants go to the users and teams given, never to the whole tenant. Grants may be applied before approval; nothing is usable until the server and its tools are approved. Emits one `mcp-gateway.permission.granted` per grant and answers the server. Needs `mcp_gateway/server#manage`; a server that is missing, of another tenant or not manageable is `404`.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      { $ref: "#/components/parameters/Id" },
      { $ref: "#/components/parameters/IfMatch" },
      { $ref: "#/components/parameters/IdempotencyKey" },
    ],
    requestBody: {
      required: true,
      content: {
        "application/vnd.api+json": {
          schema: { $ref: "#/components/schemas/RecommendedPermissionApplicationsDocument" },
        },
      },
    },
    responses: {
      "200": {
        description: "The server the recommendations were applied to.",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ServersDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "404": { $ref: "#/components/responses/NotFound" },
      "409": {
        description:
          "The server has no template with recommended permissions (`code`: `server_without_template`), or its tools are not discovered yet (`server_tools_not_discovered`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "412": { $ref: "#/components/responses/PreconditionFailed" },
      "422": {
        description:
          "A grantee is not a user or team of the organisation (`code`: `grantee_unknown`); `source.pointer` names it.",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "428": { $ref: "#/components/responses/PreconditionRequired" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp_gateway/server#manage",
    "x-fundus-events": ["mcp-gateway.permission.granted"],
  },
});

/** `POST /v1/servers/{id}/apply-recommended-permissions`: Apply recommended permissions of a server. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("applyRecommendedPermissions"),
    exactIfMatch(),
    idempotency({ scopeHeader: "if-match" }),
    operationResponses({
      "200": { contentType: jsonApiMediaType, schema: serversDocumentSchema, headers: ["ETag"] },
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
      schema: recommendedPermissionApplicationsDocumentSchema,
    });
    if (!document.isOk) throw toHttpError(document.error);
    const result = await applyRecommendedPermissions(context.value, {
      serverId: path.value.id,
      ifMatch: headers.value["if-match"],
      document: document.value,
      grantTools: recordToolGrants,
    });
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
