import type { IResult } from "@fundusstack/platform-sdk/core";
import type {
  IApiError,
  IListOperations,
  IRequestSettings,
  ISortedListSelection,
} from "@fundusstack/platform-sdk/api";
import type { IExportAuditRecordsArgs } from "./IExportAuditRecordsArgs.ts";
import type { IAuditRecord } from "./IAuditRecord.ts";
import type { IAuditRecordFilter } from "./IAuditRecordFilter.ts";

/**
 * The tenant's audit log, `/v1/audit-records`, read and exported with
 * `mcp-gateway.read_audit`; pseudonyms stay pseudonyms. `list` and `page`
 * take `{ filter?, sort?, pageSize? }`; sort field `startedAt`, newest
 * first by default.
 */
export interface IAuditRecordsResource extends IListOperations<
  ISortedListSelection<IAuditRecordFilter>,
  IAuditRecord
> {
  /** `GET /v1/audit-records/{id}`: one record with the explanation of its decision. */
  readonly get: (id: string, options?: IRequestSettings) => Promise<IResult<IAuditRecord, IApiError>>;
  /**
   * `GET /v1/audit-records/export`: the final records of the range as JSON
   * lines, oldest first, as the gateway streams them; each export is an
   * event (`mcp-gateway.audit_records.exported`).
   */
  readonly exportRecords: (
    input: IExportAuditRecordsArgs,
  ) => Promise<IResult<ReadableStream<Uint8Array>, IApiError>>;
}
