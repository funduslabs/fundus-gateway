import { JSON_API_MEDIA_TYPE, readValidatedPath, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { auditRecordPathSchema } from "../../../../../modules/audit/schemas/auditRecordPathSchema.ts";
import { auditRecordsDocumentSchema } from "../../../../../modules/audit/schemas/auditRecordsDocumentSchema.ts";
import { getAuditRecord } from "../../../../../modules/audit/services/getAuditRecord.ts";

defineRouteMeta({
  openAPI: {
    operationId: "getAuditRecord",
    tags: ["audit"],
    summary: "Get an audit record",
    description:
      'One audit record with the explanation of its decision ("why was this blocked?"): the rule that applied, the permission evaluated, a summary and the next step. A call stopped by a kill switch or a blocked server says "stopped by an administrator", without the kill switch or its reason. Readable with `mcp-gateway.read_audit`; a record that is missing, of another tenant or not readable is `404`.',
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "fields[audit-records]",
        in: "query",
        schema: { type: "string" },
        description:
          "Comma-separated attributes and relationships of `audit-records` to return; the others are left out.",
      },
      { $ref: "#/components/parameters/Id" },
    ],
    responses: {
      "200": {
        description: "OK",
        headers: { ETag: { $ref: "#/components/headers/ETag" } },
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/AuditRecordsDocument" } },
        },
      },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
      "404": { $ref: "#/components/responses/NotFound" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.read_audit",
    "x-fundus-events": [],
  },
});

/** `GET /v1/audit-records/{id}`: Get an audit record. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("getAuditRecord"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: auditRecordsDocumentSchema, headers: ["ETag"] },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const path = await readValidatedPath(event, auditRecordPathSchema);
    if (!path.isOk) throw toHttpError(path.error);
    const result = await getAuditRecord(context.value, path.value.id);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
