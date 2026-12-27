import type { IAuditSearch } from "../../../interfaces/IAuditSearch.ts";
import type { IAuditSearchOptionalKey } from "../interfaces/IAuditSearchOptionalKey.ts";

/**
 * Drops keys of the explorer's state.
 * @param search The explorer's state.
 * @param keys The keys to drop.
 * @returns The state without them.
 */
export function auditSearchWithout(
  search: IAuditSearch,
  ...keys: readonly IAuditSearchOptionalKey[]
): IAuditSearch {
  const next = { ...search };
  for (const key of keys) delete next[key];
  return next;
}
