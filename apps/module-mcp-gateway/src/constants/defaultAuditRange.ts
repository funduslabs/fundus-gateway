import type { AuditRange } from "../interfaces/AuditRange.ts";

/** The ranges when the URL names none: the day before now. */
export const defaultAuditRange = "24h" satisfies AuditRange;
