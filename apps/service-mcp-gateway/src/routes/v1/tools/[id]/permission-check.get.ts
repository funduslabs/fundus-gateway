import { jsonApiMediaType, readValidatedPath, readValidatedQuery } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../../http/readRequestContext.ts";
import {
  checkToolPermission,
  checkToolPermissionQuerySchema,
  toolPathSchema,
  toolPermissionChecksDocumentSchema,
} from "../../../../modules/permissions/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "checkToolPermission",
    tags: ["permissions"],
    summary: "Check whether a person may call a tool",
    description:
      "Whether a user or service account may call the tool now, and if not, why (ADR 0001 §3): `allowed` is what the gateway enforces for a `tools/call` (`tool#call`, or `tool#admit` while the tool's server is in observe mode in PostgreSQL too, ADR 0026 §2), `call` whether the call is granted and available (`tool#call`), `granted` whether they hold a grant on the tool or its server directly or through a team, `available` whether the tool is approved, its listed definition is its pinned one (ADR 0013 §2; PostgreSQL decides first) and neither it nor its server is stopped, and `admitted` whether they may use the gateway and are not stopped. Fully consistent: a grant or revocation shows on the next check. Needs `mcp_gateway.manage_servers`; without it the caller is refused with `403` before anything is looked up, and a tool that is missing or of another tenant is `404`. A subject outside the organization is allowed nothing.",
    servers: [
      {
        url: "https://{tenantHost}/api/mcp-gateway",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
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
        schema: { type: "string", pattern: "^(usr|sac)_[0-9a-hjkmnp-tv-z]{26}$" },
        description: "The user (`usr_…`) or service account (`sac_…`).",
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
    "x-fundus-permission": "mcp_gateway.manage_servers",
    "x-fundus-events": [],
  },
});

/** `GET /v1/tools/{id}/permission-check`: Check whether a person may call a tool. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("checkToolPermission"),
    operationResponses({
      "200": { contentType: jsonApiMediaType, schema: toolPermissionChecksDocumentSchema },
    }),
  ],
  handler: async (event) => {
    const path = await readValidatedPath(event, toolPathSchema);
    const query = await readValidatedQuery(event, { schema: checkToolPermissionQuerySchema });
    return checkToolPermission(readRequestContext(event), { toolId: path.id, query });
  },
});
