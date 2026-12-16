import type { AuditRangeProblem } from "../interfaces/AuditRangeProblem.ts";
import type { AuditSearch } from "../interfaces/AuditSearch.ts";
import { isTime } from "./isTime.ts";

/**
 * What is wrong with the range, or `undefined`.
 * @param search The explorer's state.
 * @returns The problem of its range, or `undefined`.
 */
export function rangeProblemOf(search: AuditSearch): AuditRangeProblem | undefined {
  if (search.range !== "custom") return undefined;
  if (search.from === undefined) return "fromMissing";
  if (search.to === undefined) return undefined;
  if (!isTime(search.to)) return "toInvalid";
  if (Date.parse(search.to) <= Date.parse(search.from)) return "toBeforeFrom";
  return undefined;
}
