import type { IAuditSearch } from "../../../interfaces/IAuditSearch.ts";
import type { IAuditSearchOptionalKey } from "../interfaces/IAuditSearchOptionalKey.ts";
import { auditSearchWithout } from "./auditSearchWithout.ts";

/**
 * Sets a key of the explorer's state, or drops it for `null`, and drops the keys it clears.
 * @param search The explorer's state.
 * @param key The key to set.
 * @param value Its value, or `null` to drop it.
 * @param cleared The keys the change clears.
 * @returns The changed state.
 */
export function auditSearchWith(
  search: IAuditSearch,
  key: IAuditSearchOptionalKey,
  value: string | null,
  ...cleared: readonly IAuditSearchOptionalKey[]
): IAuditSearch {
  return value === null
    ? auditSearchWithout(search, key, ...cleared)
    : { ...auditSearchWithout(search, ...cleared), [key]: value };
}
