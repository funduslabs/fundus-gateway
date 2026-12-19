import { APPROVAL_STATUS_FILTERS } from "../constants/APPROVAL_STATUS_FILTERS.ts";
import type { IApprovalStatusFilter } from "../interfaces/IApprovalStatusFilter.ts";

/**
 * Whether a value, such as the value of a segmented control, names a status filter of the inbox.
 * @param value The value.
 * @returns Whether it is a key of `APPROVAL_STATUS_FILTERS`.
 */
export function isApprovalStatusFilter(value: string): value is IApprovalStatusFilter {
  return Object.hasOwn(APPROVAL_STATUS_FILTERS, value);
}
