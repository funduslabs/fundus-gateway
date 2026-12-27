import { JSON_API_MEDIA_TYPE, readValidatedRequestBody, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { idempotency } from "../../../../../services/idempotency.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { reidentificationsCreateDocumentSchema } from "../../../../../modules/reidentifications/schemas/reidentificationsCreateDocumentSchema.ts";
import { reidentificationsDocumentSchema } from "../../../../../modules/reidentifications/schemas/reidentificationsDocumentSchema.ts";
import { createReidentification } from "../../../../../modules/reidentifications/services/createReidentification.ts";
import { requireReidentificationRequester } from "../../../../../modules/reidentifications/services/requireReidentificationRequester.ts";

defineRouteMeta({
  openAPI: {
    operationId: "createReidentification",
    tags: ["reidentifications"],
    summary: "Request a re-identification",
    description:
      "Asks who is behind the pseudonym of the cited audit records. The records (1 to 100) must all name the same pseudonym; because a pseudonym is stable, the answer identifies the person in every record with it, and the cited records are the occasion the approver judges. The reason (20 to 2,000 characters) is shown to the approver. A different person with the same permissions approves or rejects it within 7 days; after an approval only the requester can reveal the identity, once. Needs `mcp-gateway.reidentify_audit` and `mcp-gateway.read_audit`, also through a client acting for the person; only people hold `mcp-gateway.reidentify_audit`, so a service account is `403` `permission_missing`. With an `Idempotency-Key`, a retry after a lost answer replays it, once the permissions are checked again; without one it is `409` `reidentification_open` while the request waits for its decision, and the request is found in the list.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [{ $ref: "#/components/parameters/IdempotencyKey" }],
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
          "The caller lacks `mcp-gateway.reidentify_audit` or `mcp-gateway.read_audit` (`code`: `permission_missing`); a service account never holds `mcp-gateway.reidentify_audit`.",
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
    "x-fundus-permission": "mcp-gateway.reidentify_audit",
    "x-fundus-events": ["mcp-gateway.reidentification.requested"],
  },
});

/** `POST /v1/reidentifications`: Request a re-identification. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("createReidentification"),
    // The caller is checked before a replay, which answers the stored reason and pseudonym.
    async (event) => {
      const context = readRequestContext(event);
      if (!context.isOk) throw toHttpError(context.error);
      const permitted = await requireReidentificationRequester(context.value);
      if (!permitted.isOk) throw toHttpError(permitted.error);
    },
    idempotency(),
    operationResponses({
      "201": { contentType: JSON_API_MEDIA_TYPE, schema: reidentificationsDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const document = await readValidatedRequestBody(event, {
      contentType: JSON_API_MEDIA_TYPE,
      schema: reidentificationsCreateDocumentSchema,
    });
    if (!document.isOk) throw toHttpError(document.error);
    const result = await createReidentification(context.value, document.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
