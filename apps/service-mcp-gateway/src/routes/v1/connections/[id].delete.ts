import { readValidatedPath } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../http/readRequestContext.ts";
import { connectionPathSchema, revokeConnection } from "../../../modules/connections/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "revokeConnection",
    tags: ["connections"],
    summary: "Revoke your connection",
    description:
      "Revokes one of the caller's own connections (ADR 0025): the gateway asks the target to revoke the grant where its authorization server offers revocation (RFC 7009), then deletes the encrypted tokens, also when the target refuses or does not answer. The caller's next call to the server is refused with the link to connect again (`-31004`). A connection is not configuration, so no `If-Match`. A connection that is missing, of another person or of another tenant is `404`. Emits `mcp_gateway.connection_revoked` naming the person by pseudonym.",
    servers: [
      {
        url: "https://{tenantHost}/api/mcp-gateway",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [{ $ref: "#/components/parameters/Id" }],
    responses: {
      "204": { $ref: "#/components/responses/NoContent" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
      "404": { $ref: "#/components/responses/NotFound" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp_gateway.use; only the caller's own connections",
    "x-fundus-events": ["mcp_gateway.connection_revoked"],
  },
});

/** `DELETE /v1/connections/{id}`: Revoke your connection. */
export default defineHandler({
  middleware: [...authenticatedOperation("revokeConnection"), operationResponses({ "204": {} })],
  handler: async (event) => {
    const path = await readValidatedPath(event, connectionPathSchema);
    return revokeConnection(readRequestContext(event), path.id);
  },
});
