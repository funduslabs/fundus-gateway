import type { ListRowsRequest } from "@funduslabs/server";
import type { AuditRecordFilters } from "./AuditRecordFilters.ts";

/** A page request of `listAuditRecordRows` with the filters of `listAuditRecords`. */
export interface AuditRecordListFilters extends ListRowsRequest, AuditRecordFilters {}
