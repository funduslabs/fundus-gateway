import { JSON_API_MEDIA_TYPE, readValidatedQuery, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { auditRecordsListDocumentSchema } from "../../../../../modules/audit/schemas/auditRecordsListDocumentSchema.ts";
import { listAuditRecords } from "../../../../../modules/audit/services/listAuditRecords.ts";
import { listAuditRecordsQuerySchema } from "../../../../../modules/audit/schemas/listAuditRecordsQuerySchema.ts";

defineRouteMeta({
  openAPI: {
    operationId: "listAuditRecords",
    tags: ["audit"],
    summary: "List the audit records",
    description:
      "The tenant's audit log: one record per call, with the decision, why, and how the call ended, and the explanation of the decision. A person is named by their pseudonym only, which is never resolved here; a client by its label (`Client 2`; `Console` for a call with a browser session), never its id or name; the trace id is not shown. Readable with `mcp-gateway.read_audit`; without it it is `403`. Default order: newest first.",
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
      { $ref: "#/components/parameters/PageSize" },
      { $ref: "#/components/parameters/PageAfter" },
      { $ref: "#/components/parameters/PageBefore" },
      { $ref: "#/components/parameters/AuditFilterFrom" },
      { $ref: "#/components/parameters/AuditFilterTo" },
      { $ref: "#/components/parameters/AuditFilterDecision" },
      { $ref: "#/components/parameters/AuditFilterReason" },
      { $ref: "#/components/parameters/AuditFilterOutcome" },
      { $ref: "#/components/parameters/AuditFilterVirtualServer" },
      { $ref: "#/components/parameters/AuditFilterServer" },
      { $ref: "#/components/parameters/AuditFilterTool" },
      { $ref: "#/components/parameters/AuditFilterPrincipal" },
      { $ref: "#/components/parameters/AuditFilterClient" },
      {
        name: "sort",
        in: "query",
        schema: { type: "string" },
        description: "Comma-separated, `-` for descending. Fields: `startedAt`.",
      },
    ],
    responses: {
      "200": {
        description: "OK",
        content: {
          "application/vnd.api+json": { schema: { $ref: "#/components/schemas/AuditRecordsListDocument" } },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.read_audit",
    "x-fundus-events": [],
  },
});

/** `GET /v1/audit-records`: List the audit records. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("listAuditRecords"),
    operationResponses({
      "200": { contentType: JSON_API_MEDIA_TYPE, schema: auditRecordsListDocumentSchema },
    }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const query = await readValidatedQuery(event, { schema: listAuditRecordsQuerySchema });
    if (!query.isOk) throw toHttpError(query.error);
    const result = await listAuditRecords(context.value, query.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
