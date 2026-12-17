import type { IResult } from "@fundusstack/core";
import type { ApiError, ListOperations, RequestOptions, SortedListInput } from "@fundusstack/api-client";
import type { AuditExportInput } from "./AuditExportInput.ts";
import type { AuditRecord } from "./AuditRecord.ts";
import type { AuditRecordFilter } from "./AuditRecordFilter.ts";

/**
 * The tenant's audit log, `/v1/audit-records`, read and exported with
 * `mcp-gateway.read_audit`; pseudonyms stay pseudonyms. `list` and `page`
 * take `{ filter?, sort?, pageSize? }`; sort field `startedAt`, newest
 * first by default.
 */
export interface AuditRecordsResource extends ListOperations<
  SortedListInput<AuditRecordFilter>,
  AuditRecord
> {
  /** `GET /v1/audit-records/{id}`: one record with the explanation of its decision. */
  readonly get: (id: string, options?: RequestOptions) => Promise<IResult<AuditRecord, ApiError>>;
  /**
   * `GET /v1/audit-records/export`: the final records of the range as JSON
   * lines, oldest first, as the gateway streams them; each export is an
   * event (`mcp-gateway.audit_records.exported`).
   */
  readonly exportRecords: (input: AuditExportInput) => Promise<IResult<ReadableStream<Uint8Array>, ApiError>>;
}
