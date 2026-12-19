import { sql, type SQL } from "drizzle-orm";
import { auditRecord } from "../../../tables/auditRecord.ts";

/**
 * The sort expressions of audit records: the column itself, stored in
 * milliseconds like cursors, so the index on `(tenant_id, started_at)`
 * serves the order and the cursor.
 */
export const auditRecordSortColumns: Readonly<Record<string, SQL>> = {
  startedAt: sql`${auditRecord.startedAt}`,
  id: sql`${auditRecord.id}`,
};
