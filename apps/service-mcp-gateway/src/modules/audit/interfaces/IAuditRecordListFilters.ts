import type { IListRowsRequest } from "@fundusstack/server";
import type { IAuditRecordFilters } from "./IAuditRecordFilters.ts";

/** A page request of `listAuditRecordRows` with the filters of `listAuditRecords`. */
export interface IAuditRecordListFilters extends IListRowsRequest, IAuditRecordFilters {}
