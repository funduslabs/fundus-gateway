import type { AuditSearch } from "../../../interfaces/AuditSearch.ts";

/**
 * Drops keys of the explorer's state.
 * @param search The explorer's state.
 * @param keys The keys to drop.
 * @returns The state without them.
 */
export function auditSearchWithout(search: AuditSearch, ...keys: (keyof AuditSearch)[]): AuditSearch {
  const next: Record<string, unknown> = { ...search };
  for (const key of keys) delete next[key];
  return next as unknown as AuditSearch;
}
