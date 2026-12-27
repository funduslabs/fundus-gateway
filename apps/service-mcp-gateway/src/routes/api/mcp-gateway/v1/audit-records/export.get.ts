import { readValidatedQuery, toHttpError } from "@fundusstack/server-sdk/http";
import { defineHandler, defineRouteMeta } from "nitro";
import { authenticatedOperation } from "../../../../../services/authenticatedOperation.ts";
import { operationResponses } from "../../../../../services/operationResponses.ts";
import { readRequestContext } from "../../../../../services/readRequestContext.ts";
import { exportAuditRecords } from "../../../../../modules/audit/services/exportAuditRecords.ts";
import { exportAuditRecordsQuerySchema } from "../../../../../modules/audit/schemas/exportAuditRecordsQuerySchema.ts";
import { JSON_LINES_MEDIA_TYPE } from "../../../../../modules/audit/constants/JSON_LINES_MEDIA_TYPE.ts";

defineRouteMeta({
  openAPI: {
    operationId: "exportAuditRecords",
    tags: ["audit"],
    summary: "Export the audit records",
    description:
      "The tenant's audit records started from `filter[from]` (inclusive) to `filter[to]` (exclusive; or to the time of the export, whichever is earlier) that reached their final state by the end of that range (`finishedAt` at or before it), filtered like the list; bounds at most to the millisecond. The count of the event and the records come from one snapshot, streamed oldest first as JSON lines: the records (`format=json`) or OCSF 1.10.0 API Activity events with the Security Control profile (`format=ocsf`). Pseudonyms stay pseudonyms and clients labels (`Client 2`, `Console`, in OCSF `src_endpoint.name`); the client's id and name and the trace id are not exported. Each export emits `mcp-gateway.audit_records.exported` with the format, the range and the number of records, before the first record is sent. An export takes the records out of the gateway's retention. Needs `mcp-gateway.read_audit`; without it it is `403` and emits no event.",
    servers: [
      {
        url: "https://{tenantHost}",
        variables: { tenantHost: { default: "acme.example.com" } },
      },
    ],
    parameters: [
      {
        name: "format",
        in: "query",
        schema: { type: "string", enum: ["json", "ocsf"], default: "json" },
        description: "`json`: one audit record per line; `ocsf`: one OCSF API Activity event per line.",
      },
      {
        name: "filter[from]",
        in: "query",
        required: true,
        schema: { type: "string", format: "date-time" },
        description: "Records started at or after this time (ISO 8601 with an offset).",
      },
      { $ref: "#/components/parameters/AuditFilterTo" },
      { $ref: "#/components/parameters/AuditFilterDecision" },
      { $ref: "#/components/parameters/AuditFilterReason" },
      { $ref: "#/components/parameters/AuditFilterOutcome" },
      { $ref: "#/components/parameters/AuditFilterVirtualServer" },
      { $ref: "#/components/parameters/AuditFilterServer" },
      { $ref: "#/components/parameters/AuditFilterTool" },
      { $ref: "#/components/parameters/AuditFilterPrincipal" },
      { $ref: "#/components/parameters/AuditFilterClient" },
    ],
    responses: {
      "200": {
        description:
          "The records as JSON lines, oldest first; `Content-Disposition` names a file. With `format=json` each line is an `AuditRecordExportLine` (see that schema); with `format=ocsf` an OCSF 1.10.0 API Activity event (class 6003, profile Security Control) as the OCSF schema defines it.",
        headers: {
          "Content-Disposition": {
            schema: { type: "string" },
            description:
              "`attachment` with the file name `audit-records.jsonl` or `audit-records.ocsf.jsonl`.",
          },
        },
        content: {
          "application/x-ndjson": {
            schema: { type: "string", description: "One JSON object per line." },
          },
        },
      },
      "400": { $ref: "#/components/responses/BadRequest" },
      "401": { $ref: "#/components/responses/Unauthorized" },
      "403": { $ref: "#/components/responses/Forbidden" },
    },
    security: [{ bearerToken: [] }, { sessionCookie: [] }],
    "x-fundus-permission": "mcp-gateway.read_audit",
    "x-fundus-protocol": "https://github.com/ndjson/ndjson-spec",
    "x-fundus-events": ["mcp-gateway.audit_records.exported"],
  },
});

/** `GET /v1/audit-records/export`: Export the audit records. */
export default defineHandler({
  middleware: [
    ...authenticatedOperation("exportAuditRecords"),
    operationResponses({ "200": { contentType: JSON_LINES_MEDIA_TYPE } }),
  ],
  handler: async (event) => {
    const context = readRequestContext(event);
    if (!context.isOk) throw toHttpError(context.error);
    const query = await readValidatedQuery(event, { schema: exportAuditRecordsQuerySchema });
    if (!query.isOk) throw toHttpError(query.error);
    const result = await exportAuditRecords(context.value, query.value);
    if (!result.isOk) throw toHttpError(result.error);
    return result.value;
  },
});
