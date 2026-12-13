import { jsonApiMediaType, readValidatedPath } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../http/readRequestContext.ts";
import {
  approvalPathSchema,
  approvalsDocumentSchema,
  getApproval,
} from "../../../modules/approvals/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getApproval",
    tags: ["approvals"],
    summary: "Get an approval",
    description:
      "One approval request with what it approves (`snapshot`), its warnings and every decision. A tool's request shows the diff of its definition: the pinned definition it replaces (`previous`, `null` for a new tool), the new one (`current`), each with its hash, and the names of the members that differ (`changedFields`). Readable with `mcp_gateway.manage_servers` or `mcp_gateway.approve_servers`; without one the caller is refused with `403` before anything is looked up, and an approval that is missing or of another tenant is `404`.",
    servers: [
      {
        url: "https://{tenantHost}/api/mcp-gateway",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [{ $ref: "#/components/parameters/Id" }],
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
    "x-fundus-permission": "mcp_gateway.manage_servers or mcp_gateway.approve_servers",
    "x-fundus-events": [],
  },
});

/** `GET /v1/approvals/{id}`: Get an approval. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getApproval"),
    operationResponses({
      "200": { contentType: jsonApiMediaType, schema: approvalsDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const path = await readValidatedPath(event, approvalPathSchema);
    return getApproval(readRequestContext(event), path.id);
  },
});
