import type { IAuditDecisionFilter } from "../interfaces/IAuditDecisionFilter.ts";

/** The decision filters of the explorer, in the order it offers them; `all` filters nothing. */
export const AUDIT_DECISION_FILTERS = [
  "all",
  "denied",
  "observed",
  "allowed",
] as const satisfies readonly IAuditDecisionFilter[];
