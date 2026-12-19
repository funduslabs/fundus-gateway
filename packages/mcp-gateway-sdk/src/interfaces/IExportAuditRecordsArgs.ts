import type { RequestOptions } from "@fundusstack/api-client";
import type { IAuditRecordFilter } from "./IAuditRecordFilter.ts";

/** What `auditRecords.exportRecords` exports: a time range with a start, filtered like the list. */
export interface IExportAuditRecordsArgs extends RequestOptions {
  /** `json` (the records, the default) or `ocsf` (OCSF 1.10.0 API Activity events). */
  readonly format?: "json" | "ocsf";
  /** The filters; `from` is required. */
  readonly filter: IAuditRecordFilter & { readonly from: string };
}
