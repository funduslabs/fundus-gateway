import { readValidatedHeaders, readValidatedPath, toHttpError } from "@fundusstack/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../http/middlewares/authenticatedOperation.ts";
import { operationResponses } from "../../../../../http/middlewares/operationResponses.ts";
import { readRequestContext } from "../../../../../http/readRequestContext.ts";
import { permissionPathSchema } from "../../../../../modules/permissions/schemas/permissionPathSchema.ts";
import { deletePermission } from "../../../../../modules/permissions/services/deletePermission.ts";
import { ifMatchHeadersSchema } from "../../../../../modules/servers/schemas/ifMatchHeadersSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "deletePermission",
    tags: ["permissions"],
    summary: "Revoke a permission",
    description:
      "Revokes a grant: its relationship is deleted from SpiceDB, also when the subject has left the organization meanwhile. Needs `mcp_gateway/server#manage` on its server; a grant that is missing, of another tenant or on a server the caller does not manage is `404`. The grant is `revoking` until SpiceDB confirmed the deletion, then it is gone. The answer comes once SpiceDB applied the deletion and its ZedToken is stored, so the revoked relationship no longer counts on the next check; access through another grant, or observe mode, stays. When SpiceDB cannot apply it now, the answer is `503` `relationships_not_applied`, the grant stays `revoking` and the gateway keeps applying the deletion; revoking it again (with its current `ETag`) queues the deletion again. Emits `mcp-gateway.permission.revoked` once.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [{ $ref: "#/components/parameters/Id" }, { $ref: "#/components/parameters/IfMatch" }],
    responses: {
      "204": { $ref: "#/components/responses/NoContent" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "404": { $ref: "#/components/responses/NotFound" },
      "412": { $ref: "#/components/responses/PreconditionFailed" },
      "428": { $ref: "#/components/responses/PreconditionRequired" },
      "503": { $ref: "#/components/responses/RelationshipsNotApplied" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.manage_servers",
    "x-fundus-events": ["mcp-gateway.permission.revoked"],
  },
});

/** `DELETE /v1/permissions/{id}`: Revoke a permission. */
export default defineHandler({
  middleware: [...authenticatedOperation("deletePermission"), operationResponses({ "204": {} })],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, permissionPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const headers = readValidatedHeaders(event, ifMatchHeadersSchema);
    if (!headers.isOk) throw toHttpError(headers.error);
    const result = await deletePermission(context.value, {
      permissionId: path.value.id,
      ifMatch: headers.value["if-match"],
    });
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
