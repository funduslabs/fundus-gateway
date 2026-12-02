import { jsonApiMediaType, readValidatedPath, readValidatedRequestBody } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../../http/readRequestContext.ts";
import {
  approvalPathSchema,
  approvalsDocumentSchema,
  rejectApprovalDocumentSchema,
} from "../../../../modules/approvals/index.ts";
import { decideApprovalRequest } from "../../../../modules/servers/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "rejectApproval",
    tags: ["approvals"],
    summary: "Reject an approval",
    description:
      "Rejects a pending approval request with a reason. Needs `mcp_gateway/server#approve` on its server; an approval that is missing, of another tenant or whose server the caller may not approve is `404`. For a server's request the server becomes `rejected` and `mcp_gateway.server_rejected` is emitted; a new URL asks for approval again. For a tool's request (ADR 0013 §3) the tool becomes `rejected` and stays withheld, `mcp_gateway.tool_rejected` is emitted and the server is unchanged; a new definition of the tool asks again.",
    servers: [
      {
        url: "https://{tenantHost}/api/mcp-gateway",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [{ $ref: "#/components/parameters/Id" }],
    requestBody: {
      required: true,
      content: {
        "application/vnd.api+json": { schema: { $ref: "#/components/schemas/RejectApprovalDocument" } },
      },
    },
    responses: {
      "200": {
        description: "OK",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ApprovalsDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "404": { $ref: "#/components/responses/NotFound" },
      "409": { $ref: "#/components/responses/ApprovalConflict" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp_gateway.approve_servers (server#approve)",
    "x-fundus-events": ["mcp_gateway.server_rejected", "mcp_gateway.tool_rejected"],
  },
});

/** `POST /v1/approvals/{id}/reject`: Reject an approval. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("rejectApproval"),
    operationResponses({
      "200": { contentType: jsonApiMediaType, schema: approvalsDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const path = await readValidatedPath(event, approvalPathSchema);
    const document = await readValidatedRequestBody(event, {
      contentType: jsonApiMediaType,
      schema: rejectApprovalDocumentSchema,
    });
    return decideApprovalRequest(readRequestContext(event), {
      approvalId: path.id,
      outcome: "rejected",
      reason: document?.meta.reason,
    });
  },
});
