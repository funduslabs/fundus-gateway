/** The time range of an aggregate of the audit records without `filter[from]`: the last seven days. */
export const defaultOverviewRangeMs = 7 * 24 * 60 * 60 * 1000;

/** The longest time range of the denials, as for the would-be denials (ADR 0026 §3): it reads denied records only. */
export const maxDenialsRangeDays = 92;

/** The longest time range of the usage, which reads every call of the range (ADR 0031 §6). */
export const maxUsageRangeDays = 31;

/** The most groups per server, tool or virtual server, and the most items of a list, one card shows. */
export const overviewTopCount = 10;
