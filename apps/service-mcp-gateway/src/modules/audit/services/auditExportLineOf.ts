import type { IAuditRecordRow } from "../../../interfaces/IAuditRecordRow.ts";
import { auditRecordFieldsOf } from "./auditRecordFieldsOf.ts";

/**
 * One line of a JSON export: the record's id and the fields the audit API
 * shows, with the ids of its virtual server, server and item.
 *
 * @param row - The audit record to export.
 * @returns The line's object, before it is serialised as JSON.
 */
export function auditExportLineOf(row: IAuditRecordRow): Record<string, unknown> {
  return {
    id: row.id,
    ...auditRecordFieldsOf(row),
    virtualServerId: row.virtualServerId,
    serverId: row.serverId,
    itemId: row.itemId,
  };
}
