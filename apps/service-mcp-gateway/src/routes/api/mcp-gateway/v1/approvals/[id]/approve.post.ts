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
import { approveApprovalDocumentSchema } from "../../../../../../modules/approvals/schemas/approveApprovalDocumentSchema.ts";
import { decideApprovalRequest } from "../../../../../../modules/servers/services/decideApprovalRequest.ts";

defineRouteMeta({
  openAPI: {
    operationId: "approveApproval",
    tags: ["approvals"],
    summary: "Approve an approval",
    description:
      "Approves a pending approval request. Needs `mcp_gateway/server#approve` on its server; an approval that is missing, of another tenant or whose server the caller may not approve is `404`. The requester may approve their own request; the decision records it (`isByRequester`). When the tenant asked for a second person as the request was opened (`policy.separation` `four_eyes`), its `author` may not: `409` `approver_is_requester`. One approval is enough. For a server's request the server becomes `approved`, the definitions of the tools of the request's snapshot are pinned, it and those tools become available, and `mcp-gateway.server.approved` is emitted. For a tool's request the tool's new definition is pinned, the tool becomes available again and `mcp-gateway.tool.approved` is emitted; the server is unchanged. The body and its reason are optional, unless the request has `findings` (its policy's `decisionReason` is `always`): approving despite a suspicious passage without a reason is `400` with `source.pointer` `/meta/reason`.",
    servers: [
      {
        url: "https://{tenantHost}",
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
      "422": {
        description:
          "A tool definition to pin has an input or output schema above 256 KB or 32 levels of nesting (`code`: `tool_schema_too_large`); reject the approval instead.",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.approve_servers",
    "x-fundus-events": ["mcp-gateway.server.approved", "mcp-gateway.tool.approved"],
  },
});

/** `POST /v1/approvals/{id}/approve`: Approve an approval. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("approveApproval"),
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
      schema: approveApprovalDocumentSchema,
    });
    if (!document.isOk) throw toHttpError(document.error);
    const result = await decideApprovalRequest(context.value, {
      approvalId: path.value.id,
      outcome: "approved",
      reason: document.value?.meta.reason,
    });
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
