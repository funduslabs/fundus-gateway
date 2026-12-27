import { APPROVAL_STATUSES } from "../constants/APPROVAL_STATUSES.ts";

/**
 * The status of a stored approval request. The table's check admits only
 * the statuses of `@fundusstack/server-sdk/approvals`.
 * @param value - The stored `status`.
 * @returns The status; throws for one the table's check refuses.
 */
export function approvalStatusOf(value: string): (typeof APPROVAL_STATUSES)[number] {
  const status = APPROVAL_STATUSES.find((known) => known === value);
  if (status === undefined) throw new Error(`An approval has the unknown status ${value}.`);
  return status;
}
