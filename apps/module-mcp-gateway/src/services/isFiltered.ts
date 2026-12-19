import type { IAuditSearch } from "../interfaces/IAuditSearch.ts";

/**
 * Whether the state filters anything besides the range.
 * @param search The explorer's state.
 * @returns `true` when it filters by decision or by an id.
 */
export function isFiltered(search: IAuditSearch): boolean {
  return (
    search.decision !== "all" ||
    [search.virtualServer, search.server, search.tool, search.principal, search.client].some(
      (value) => value !== undefined,
    )
  );
}
