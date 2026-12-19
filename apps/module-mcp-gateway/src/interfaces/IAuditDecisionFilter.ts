/** A decision filter of the explorer: `all` filters nothing, the others show only records of that decision. */
export type IAuditDecisionFilter = "all" | "denied" | "observed" | "allowed";
