import { DEFAULT_AUDIT_RANGE } from "../constants/DEFAULT_AUDIT_RANGE.ts";
import type { IAuditSearch } from "../interfaces/IAuditSearch.ts";

/**
 * The search parameters of the explorer's state, without defaults, for links and navigation.
 * @param search The explorer's state.
 * @returns The search parameters.
 */
export function searchParamsOf(search: IAuditSearch): Record<string, string> {
  const { range, decision, ...rest } = search;
  return {
    ...(range === DEFAULT_AUDIT_RANGE ? {} : { range }),
    ...(decision === "all" ? {} : { decision }),
    ...Object.fromEntries(Object.entries(rest).filter(([, value]) => value !== undefined)),
  };
}
