import type { IAuditSearch } from "../../../interfaces/IAuditSearch.ts";
import type { IAuditSearchWithArgs } from "../interfaces/IAuditSearchWithArgs.ts";
import { auditSearchWithout } from "./auditSearchWithout.ts";

/**
 * Sets a key of the explorer's state, or drops it for `null`, and drops the keys it clears.
 * @param search The explorer's state.
 * @param change The key to set, its value or `null` to drop it, and the keys the change clears.
 * @returns The changed state.
 */
export function auditSearchWith(
  search: IAuditSearch,
  { key, value, cleared = [] }: IAuditSearchWithArgs,
): IAuditSearch {
  return value === null
    ? auditSearchWithout(search, key, ...cleared)
    : { ...auditSearchWithout(search, ...cleared), [key]: value };
}
