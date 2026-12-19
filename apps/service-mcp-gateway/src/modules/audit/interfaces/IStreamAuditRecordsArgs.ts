import type { ITenantSnapshot } from "../../../interfaces/ITenantSnapshot.ts";
import type { IAuditRecordRow } from "../../../interfaces/IAuditRecordRow.ts";
import type { IAuditRecordFilters } from "./IAuditRecordFilters.ts";

/** What `streamAuditRecords` needs: the open snapshot, the filters and the line of a record. */
export interface IStreamAuditRecordsArgs {
  /** The snapshot the count was read from; the stream closes it. */
  readonly snapshot: ITenantSnapshot;
  /** The filters of the export. */
  readonly filters: IAuditRecordFilters;
  /** The JSON line of a record. */
  readonly lineOf: (row: IAuditRecordRow) => unknown;
}
