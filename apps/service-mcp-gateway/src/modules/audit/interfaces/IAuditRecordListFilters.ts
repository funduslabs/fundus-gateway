import type { IListRowsRequest } from "@fundusstack/server-sdk/http";
import type { IAuditRecordFilters } from "./IAuditRecordFilters.ts";

/** A page request of `listAuditRecordRows` with the filters of `listAuditRecords`. */
export interface IAuditRecordListFilters extends IListRowsRequest, IAuditRecordFilters {}
