import { defaultAuditRange } from "../constants/defaultAuditRange.ts";
import type { AuditSearch } from "../interfaces/AuditSearch.ts";

/**
 * The search parameters of the explorer's state, without defaults, for links and navigation.
 * @param search The explorer's state.
 * @returns The search parameters.
 */
export function searchParamsOf(search: AuditSearch): Record<string, string> {
  const { range, decision, ...rest } = search;
  return {
    ...(range === defaultAuditRange ? {} : { range }),
    ...(decision === "all" ? {} : { decision }),
    ...Object.fromEntries(Object.entries(rest).filter(([, value]) => value !== undefined)),
  };
}
