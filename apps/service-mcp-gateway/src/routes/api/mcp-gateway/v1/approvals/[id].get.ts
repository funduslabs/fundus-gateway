import { JSON_API_MEDIA_TYPE, readValidatedPath, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { approvalPathSchema } from "../../../../../modules/approvals/schemas/approvalPathSchema.ts";
import { approvalsDocumentSchema } from "../../../../../modules/approvals/schemas/approvalsDocumentSchema.ts";
import { getApproval } from "../../../../../modules/approvals/services/getApproval.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getApproval",
    tags: ["approvals"],
    summary: "Get an approval",
    description:
      "One approval request with what it approves (`snapshot`), its warnings and every decision. A tool's request shows the diff of its definition: the pinned definition it replaces (`previous`, `null` for a new tool), the new one (`current`), each with its hash, and the names of the members that differ (`changedFields`). Needs `mcp-gateway.use` and, to read approvals, `mcp-gateway.manage_servers` or `mcp-gateway.approve_servers` as well; without them the caller is refused with `403` before anything is looked up, and an approval that is missing or of another tenant is `404`.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[approvals]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `approvals` to return; the others are left out.",
      },
      { $ref: "#/components/parameters/Id" },
    ],
    responses: {
      "200": {
        description: "OK",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ApprovalsDocument" } },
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

/** `GET /v1/approvals/{id}`: Get an approval. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getApproval"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: approvalsDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, approvalPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const result = await getApproval(context.value, path.value.id);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
