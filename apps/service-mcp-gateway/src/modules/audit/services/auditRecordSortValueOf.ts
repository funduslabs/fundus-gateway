import type { IAuditRecordRow } from "../../../interfaces/IAuditRecordRow.ts";

/** The cursor value of a record for a sort field of `listAuditRecords`. */
export function auditRecordSortValueOf(row: IAuditRecordRow, field: string): string {
  return field === "startedAt" ? row.startedAt.toISOString() : row.id;
}
