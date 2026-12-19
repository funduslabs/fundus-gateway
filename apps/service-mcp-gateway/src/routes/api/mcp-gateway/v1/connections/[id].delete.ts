import { readValidatedPath, toHttpError } from "@fundusstack/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../http/middlewares/authenticatedOperation.ts";
import { operationResponses } from "../../../../../http/middlewares/operationResponses.ts";
import { readRequestContext } from "../../../../../http/readRequestContext.ts";
import { connectionPathSchema } from "../../../../../modules/connections/schemas/connectionPathSchema.ts";
import { deleteConnection } from "../../../../../modules/connections/services/deleteConnection.ts";

defineRouteMeta({
  openAPI: {
    operationId: "deleteConnection",
    tags: ["connections"],
    summary: "Revoke your connection",
    description:
      "Revokes one of the caller's own connections: the gateway asks the target to revoke the grant where its authorization server offers revocation (RFC 7009), then deletes the encrypted tokens, also when the target refuses or does not answer. The caller's next call to the server is refused with the link to connect again (`-31004`). `If-Match` must be the strong `ETag` of `getConnection`, so a connection that changed since it was read (a renewal, a call) is `412`. A connection that is missing, of another person or of another tenant is `404`. Emits `mcp-gateway.connection.revoked` naming the person by pseudonym.",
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
      "403": { $ref: "#/components/responses/Forbidden" },
      "404": { $ref: "#/components/responses/NotFound" },
      "412": { $ref: "#/components/responses/PreconditionFailed" },
      "428": { $ref: "#/components/responses/PreconditionRequired" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.use",
    "x-fundus-events": ["mcp-gateway.connection.revoked"],
  },
});

/** `DELETE /v1/connections/{id}`: Revoke your connection. */
export default defineHandler({
  middleware: [...authenticatedOperation("deleteConnection"), operationResponses({ "204": {} })],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, connectionPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    // The service requires `If-Match` after its permission check, so a caller without `mcp-gateway.use` gets `403`.
    const ifMatch = event.req.headers.get("if-match") ?? undefined;
    const result = await deleteConnection(context.value, {
      connectionId: path.value.id,
      ifMatch,
    });
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
