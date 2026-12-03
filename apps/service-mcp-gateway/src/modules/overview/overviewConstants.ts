/** The time range of an aggregate of the audit records without `filter[from]`: the last seven days. */
export const defaultOverviewRangeMs = 7 * 24 * 60 * 60 * 1000;

/** The longest time range of an aggregate of the audit records, as for the would-be denials (ADR 0026 §3). */
export const maxOverviewRangeDays = 92;

/** The most groups per server, tool or virtual server, and the most items of a list, one card shows. */
export const overviewTopCount = 10;
