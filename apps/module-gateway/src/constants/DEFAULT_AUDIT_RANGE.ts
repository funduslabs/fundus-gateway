import type { IAuditRange } from "../interfaces/IAuditRange.ts";

/** The ranges when the URL names none: the day before now. */
export const DEFAULT_AUDIT_RANGE = "24h" satisfies IAuditRange;
