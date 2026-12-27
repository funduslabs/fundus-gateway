import type { IAuditRecordRow } from "../../../interfaces/IAuditRecordRow.ts";

/**
 * The cursor value of a record for a sort field of `listAuditRecords`.
 *
 * @param row - The audit record on the page's edge.
 * @param field - The sort field: `startedAt`, or any other for the record's ID.
 * @returns The start time as an ISO 8601 string for `startedAt`, otherwise the record's ID.
 */
export function auditRecordSortValueOf(row: IAuditRecordRow, field: string): string {
  return field === "startedAt" ? row.startedAt.toISOString() : row.id;
}
