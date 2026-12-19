import type { InferSelectModel } from "drizzle-orm";
import type { auditRecord } from "../tables/auditRecord.ts";

/** A row of `audit_record`. */
export interface IAuditRecordRow extends InferSelectModel<typeof auditRecord> {}
