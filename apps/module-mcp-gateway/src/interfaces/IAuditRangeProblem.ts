/** Why a custom range cannot be read: no start, a malformed end, or an end not after its start. */
export type IAuditRangeProblem = "fromMissing" | "toInvalid" | "toBeforeFrom";
