import type { auditFilterOf } from "../../../services/auditFilterOf.ts";

/** The filter of the audit log's query, `undefined` while the range is incomplete. */
export type IAuditFilter = ReturnType<typeof auditFilterOf>;
