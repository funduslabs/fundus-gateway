import { searchParamsOf } from "../../../services/searchParamsOf.ts";
import type { AuditLinkFilter } from "../interfaces/AuditLinkFilter.ts";
import type { OverviewRange } from "../interfaces/OverviewRange.ts";

/**
 * The search parameters of the audit explorer for the records an answer
 * counted: exactly the answer's range, narrowed by `filter`, so the list
 * holds the calls the card counted (and those since, for none).
 * @param range The range the answer counted.
 * @param filter What the records are narrowed to.
 * @returns The search parameters of the audit explorer.
 */
export function auditLinkOf(range: OverviewRange, filter: AuditLinkFilter = {}): Record<string, string> {
  return searchParamsOf({ range: "custom", from: range.from, to: range.to, decision: "all", ...filter });
}
