import { jsonApiMediaType, readValidatedPath, readValidatedRequestBody } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../../http/readRequestContext.ts";
import {
  decideReidentification,
  reidentificationDecisionDocumentSchema,
  reidentificationPathSchema,
  reidentificationsDocumentSchema,
} from "../../../../modules/reidentifications/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "approveReidentification",
    tags: ["reidentifications"],
    summary: "Approve a re-identification",
    description:
      "Approves a re-identification as the second person (four eyes): a person with `mcp_gateway.reidentify_audit` and `mcp_gateway.read_audit` other than the requester, compared by user id (`409` `approver_is_requester`), with a comment (1 to 1,000 characters). The approver judges the reason and the cited records and never sees the identity. The requester then has `audit.reidentification.revealWindowHours` (24 by default) to reveal it once. A service account is refused with `403` `person_required` and anyone without both permissions with `403` `permission_missing`, before anything is looked up. A re-identification that is missing or of another tenant is `404`; one whose person was deleted meanwhile is closed (`409` `subject_erased`).",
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
        "application/vnd.api+json": {
          schema: { $ref: "#/components/schemas/ReidentificationDecisionDocument" },
        },
      },
    },
    responses: {
      "200": {
        description: "OK",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ReidentificationsDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
      "404": { $ref: "#/components/responses/NotFound" },
      "409": { $ref: "#/components/responses/ReidentificationDecisionConflict" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp_gateway.reidentify_audit and mcp_gateway.read_audit, not the requester",
    "x-fundus-events": ["mcp_gateway.reidentification_approved", "mcp_gateway.reidentification_closed"],
  },
});

/** `POST /v1/reidentifications/{id}/approve`: Approve a re-identification. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("approveReidentification"),
    operationResponses({
      "200": { contentType: jsonApiMediaType, schema: reidentificationsDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const path = await readValidatedPath(event, reidentificationPathSchema);
    const document = await readValidatedRequestBody(event, {
      contentType: jsonApiMediaType,
      schema: reidentificationDecisionDocumentSchema,
    });
    return decideReidentification(readRequestContext(event), {
      reidentificationId: path.id,
      outcome: "approved",
      reason: document.meta.reason,
    });
  },
});
