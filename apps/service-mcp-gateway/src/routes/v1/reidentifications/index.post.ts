import { jsonApiMediaType, readValidatedRequestBody } from "@funduslabs/server";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation, operationResponses } from "../../../http/middlewares/index.ts";
import { readRequestContext } from "../../../http/readRequestContext.ts";
import {
  reidentificationsCreateDocumentSchema,
  reidentificationsDocumentSchema,
  requestReidentification,
} from "../../../modules/reidentifications/index.ts";

defineRouteMeta({
  openAPI: {
    operationId: "requestReidentification",
    tags: ["reidentifications"],
    summary: "Request a re-identification",
    description:
      "Asks who is behind the pseudonym of the cited audit records (ADR 0003 §3). The records (1 to 100) must all name the same pseudonym; because a pseudonym is stable, the answer identifies the person in every record with it, and the cited records are the occasion the approver judges. The reason (20 to 2,000 characters) is shown to the approver. A different person with the same permissions approves or rejects it within 7 days; after an approval only the requester can reveal the identity, once. Needs `mcp_gateway.reidentify_audit` and `mcp_gateway.read_audit`, as a person signed in as themselves: a service account or an application acting for someone (`act`) is `403` `person_required`. It takes no `Idempotency-Key`: a retry after a lost answer is `409` `reidentification_open` while the request waits for its decision, and the request is found in the list.",
    servers: [
      {
        url: "https://{tenantHost}/api/mcp-gateway",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    requestBody: {
      required: true,
      content: {
        "application/vnd.api+json": {
          schema: { $ref: "#/components/schemas/ReidentificationsCreateDocument" },
        },
      },
    },
    responses: {
      "201": {
        description: "Created",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ReidentificationsDocument" } },
        },
      },
      "400": {
        description:
          "Invalid document (`code`: `invalid_request`), also when the cited records belong to a service account, which is not pseudonymised, or to more than one pseudonym (`source.pointer` `/data/relationships/auditRecords/data`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": {
        description:
          "The caller lacks `mcp_gateway.reidentify_audit` or `mcp_gateway.read_audit` (`code`: `permission_missing`), or is no person acting as themselves (`person_required`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "404": {
        description: "A cited audit record does not exist in the tenant (`code`: `not_found`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
      "409": {
        description:
          "The person behind the pseudonym was deleted (`code`: `subject_erased`), or a request for the pseudonym is waiting for its decision already (`reidentification_open`).",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/ErrorDocument" } },
        },
      },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp_gateway.reidentify_audit and mcp_gateway.read_audit",
    "x-fundus-events": ["mcp_gateway.reidentification_requested"],
  },
});

/** `POST /v1/reidentifications`: Request a re-identification. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("requestReidentification"),
    // No `Idempotency-Key` (ADR 0027 §1.4): a replay would answer the stored reason and pseudonym
    // without checking the caller again, and a retry is safe, since a second request for the
    // pseudonym is `409` `reidentification_open`.
    operationResponses({
      "201": { contentType: jsonApiMediaType, schema: reidentificationsDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const document = await readValidatedRequestBody(event, {
      contentType: jsonApiMediaType,
      schema: reidentificationsCreateDocumentSchema,
    });
    return requestReidentification(readRequestContext(event), document);
  },
});
