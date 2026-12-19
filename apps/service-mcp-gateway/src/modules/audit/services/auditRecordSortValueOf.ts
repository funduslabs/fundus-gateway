import type { AuditRecordRow } from "../../../interfaces/AuditRecordRow.ts";

/** The cursor value of a record for a sort field of `listAuditRecords`. */
export function auditRecordSortValueOf(row: AuditRecordRow, field: string): string {
  return field === "startedAt" ? row.startedAt.toISOString() : row.id;
}
