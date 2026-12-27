import {
  JSON_API_MEDIA_TYPE,
  readValidatedPath,
  readValidatedRequestBody,
  toHttpError,
} from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../../services/readRequestContext.ts";
import { approvalPathSchema } from "../../../../../../modules/approvals/schemas/approvalPathSchema.ts";
import { approvalsDocumentSchema } from "../../../../../../modules/approvals/schemas/approvalsDocumentSchema.ts";
import { rejectApprovalDocumentSchema } from "../../../../../../modules/approvals/schemas/rejectApprovalDocumentSchema.ts";
import { decideApprovalRequest } from "../../../../../../modules/servers/services/decideApprovalRequest.ts";

defineRouteMeta({
  openAPI: {
    operationId: "rejectApproval",
    tags: ["approvals"],
    summary: "Reject an approval",
    description:
      "Rejects a pending approval request with a reason. Needs `mcp_gateway/server#approve` on its server; an approval that is missing, of another tenant or whose server the caller may not approve is `404`. The `author` of a request with the policy `four_eyes` may not reject it either (`409` `approver_is_requester`). For a server's request the server becomes `rejected` and `mcp-gateway.server.rejected` is emitted; a new URL asks for approval again. For a tool's request the tool becomes `rejected` and stays withheld, `mcp-gateway.tool.rejected` is emitted and the server is unchanged; a new definition of the tool asks again.",
    servers: [
      {
        url: "https://{tenantHost}",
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
    "x-fundus-permission": "mcp-gateway.approve_servers",
    "x-fundus-events": ["mcp-gateway.server.rejected", "mcp-gateway.tool.rejected"],
  },
});

/** `POST /v1/approvals/{id}/reject`: Reject an approval. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("rejectApproval"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: approvalsDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, approvalPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const document = await readValidatedRequestBody(event, {
      contentType: JSON_API_MEDIA_TYPE,
      schema: rejectApprovalDocumentSchema,
    });
    if (!document.isOk) throw toHttpError(document.error);
    const result = await decideApprovalRequest(context.value, {
      approvalId: path.value.id,
      outcome: "rejected",
      reason: document.value?.meta.reason,
    });
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
