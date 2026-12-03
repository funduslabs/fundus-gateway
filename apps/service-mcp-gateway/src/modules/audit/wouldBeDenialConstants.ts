/** What `listWouldBeDenials` counts by: each tool, or each server with all its tools (ADR 0026 §3). */
export const wouldBeDenialGroupings = ["tool", "server"] as const;

/** The time range without `filter[from]`: the last seven days. */
export const defaultWouldBeDenialRangeMs = 7 * 24 * 60 * 60 * 1000;

/** The longest time range one request may count over, so a count stays an index range scan. */
export const maxWouldBeDenialRangeMs = 92 * 24 * 60 * 60 * 1000;

/** The most groups one answer holds, by most calls; `meta.truncated` tells when there were more. */
export const maxWouldBeDenialGroups = 1000;
