import type { auditDecisionFilters } from "../constants/auditDecisionFilters.ts";

/** A decision filter of the explorer. */
export type AuditDecisionFilter = (typeof auditDecisionFilters)[number];
