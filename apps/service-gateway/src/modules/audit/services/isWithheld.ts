import { TOOL_CALL_TOTALS_RULES } from "../constants/TOOL_CALL_TOTALS_RULES.ts";
import type { IToolCallCounts } from "../interfaces/IToolCallCounts.ts";

/**
 * Whether the totals of a day would describe the work of one person: fewer
 * than five people made the calls, or almost all calls are of one of them.
 *
 * @param counts - The counted calls.
 * @returns Whether the totals must not be answered.
 */
export function isWithheld(counts: IToolCallCounts): boolean {
  const { minPeople, maxPercentOfOnePerson } = TOOL_CALL_TOTALS_RULES;
  const calls = counts.successful + counts.failed + counts.blocked;
  return counts.people < minPeople || counts.mostOfOnePerson * 100 > calls * maxPercentOfOnePerson;
}
