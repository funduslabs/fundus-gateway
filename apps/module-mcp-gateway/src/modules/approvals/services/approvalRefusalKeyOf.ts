import { isFundusError } from "../../../services/isFundusError.ts";

/** Texts of `pages.approvals.detail`. */
const DETAIL = "pages.approvals.detail";

/**
 * The message of a refused decision, naming the next step.
 * @param error The error of the decision.
 * @returns The key of the message.
 */
export function approvalRefusalKeyOf(error: unknown): string {
  if (!isFundusError(error)) return `${DETAIL}.errorUnknown`;
  if (
    error.code === "approval_closed" ||
    error.code === "approval_already_decided" ||
    error.code === "approval_expired" ||
    error.code === "approver_is_requester" ||
    error.code === "tool_schema_too_large"
  )
    return `${DETAIL}.error.${error.code}`;
  if (error.status === 400) return `${DETAIL}.errorReason`;
  if (error.status === 403 || error.status === 404) return `${DETAIL}.errorForbidden`;
  return `${DETAIL}.errorUnknown`;
}
