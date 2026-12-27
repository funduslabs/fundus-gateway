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
import { decideReidentification } from "../../../../../../modules/reidentifications/services/decideReidentification.ts";
import { reidentificationDecisionDocumentSchema } from "../../../../../../modules/reidentifications/schemas/reidentificationDecisionDocumentSchema.ts";
import { reidentificationPathSchema } from "../../../../../../modules/reidentifications/schemas/reidentificationPathSchema.ts";
import { reidentificationsDocumentSchema } from "../../../../../../modules/reidentifications/schemas/reidentificationsDocumentSchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "approveReidentification",
    tags: ["reidentifications"],
    summary: "Approve a re-identification",
    description:
      "Approves a re-identification as the second person (four eyes): a person with `mcp-gateway.reidentify_audit` and `mcp-gateway.read_audit` other than the requester, compared by user id (`409` `approver_is_requester`), with a comment (1 to 1,000 characters). The approver judges the reason and the cited records and never sees the identity. The requester then has `audit.reidentification.revealWindowHours` (24 by default) to reveal it once. Anyone without both permissions is refused with `403` `permission_missing`, before anything is looked up; only people hold `mcp-gateway.reidentify_audit`, so a service account never passes. A re-identification that is missing or of another tenant is `404`; one whose person was deleted meanwhile is closed (`409` `subject_erased`).",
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
    "x-fundus-permission": "mcp-gateway.reidentify_audit",
    "x-fundus-events": ["mcp-gateway.reidentification.approved", "mcp-gateway.reidentification.closed"],
  },
});

/** `POST /v1/reidentifications/{id}/approve`: Approve a re-identification. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("approveReidentification"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: reidentificationsDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, reidentificationPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const document = await readValidatedRequestBody(event, {
      contentType: JSON_API_MEDIA_TYPE,
      schema: reidentificationDecisionDocumentSchema,
    });
    if (!document.isOk) throw toHttpError(document.error);
    const result = await decideReidentification(context.value, {
      reidentificationId: path.value.id,
      outcome: "approved",
      reason: document.value.meta.reason,
    });
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
