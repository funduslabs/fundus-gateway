import { apiErrorOf } from "@fundusstack/mcp-gateway-sdk/react";

/** Texts of `pages.approvals.detail`. */
const DETAIL = "pages.approvals.detail";

/**
 * The message of a refused decision, naming the next step.
 * @param error The error of the decision.
 * @returns The key of the message.
 */
export function approvalRefusalKeyOf(error: unknown): string {
  const refusal = apiErrorOf(error);
  if (refusal === undefined) return `${DETAIL}.errorUnknown`;
  if (
    refusal.code === "approval_closed" ||
    refusal.code === "approval_already_decided" ||
    refusal.code === "approval_expired" ||
    refusal.code === "approver_is_requester" ||
    refusal.code === "tool_schema_too_large"
  )
    return `${DETAIL}.error.${refusal.code}`;
  if (refusal.status === 400) return `${DETAIL}.errorReason`;
  if (refusal.status === 403 || refusal.status === 404) return `${DETAIL}.errorForbidden`;
  return `${DETAIL}.errorUnknown`;
}
