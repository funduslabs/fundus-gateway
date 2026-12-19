import type { auditRecord } from "../tables/auditRecord.ts";

/** A row of `audit_record`. */
export type IAuditRecordRow = typeof auditRecord.$inferSelect;
