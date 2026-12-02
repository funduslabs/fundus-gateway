import { jsonApiMediaType, readValidatedPath, readValidatedRequestBody } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../../http/readRequestContext.ts";
import {
  approvalPathSchema,
  approvalsDocumentSchema,
  approveApprovalDocumentSchema,
} from "../../../../modules/approvals/index.ts";
import { decideServerApproval } from "../../../../modules/servers/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "approveApproval",
    tags: ["approvals"],
    summary: "Approve an approval",
    description:
      "Approves a pending approval request. Needs `mcp_gateway/server#approve` on its server; an approval that is missing, of another tenant or whose server the caller may not approve is `404`. The requester may approve their own request; the decision records it (`byRequester`). One approval is enough: the server becomes `approved`, it and the tools of the request's snapshot become available, and `mcp_gateway.server_approved` is emitted. The body and its reason are optional.",
    servers: [
      {
        url: "https://{tenantHost}/api/mcp-gateway",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [{ $ref: "#/components/parameters/Id" }],
    requestBody: {
      required: false,
      content: {
        "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ApproveApprovalDocument" } },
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
    "x-fundus-events": ["mcp_gateway.server_approved"],
  },
});

/** `POST /v1/approvals/{id}/approve`: Approve an approval. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("approveApproval"),
    operationResponses({
      "200": { contentType: jsonApiMediaType, schema: approvalsDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const path = await readValidatedPath(event, approvalPathSchema);
    const document = await readValidatedRequestBody(event, {
      contentType: jsonApiMediaType,
      schema: approveApprovalDocumentSchema,
    });
    return decideServerApproval(readRequestContext(event), {
      approvalId: path.id,
      outcome: "approved",
      reason: document?.meta.reason,
    });
  },
});
