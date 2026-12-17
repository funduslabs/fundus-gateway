import { apiErrorOf } from "@fundusstack/mcp-gateway-sdk/react";

/** Texts of `pages.reidentifications.detail`. */
const DETAIL = "pages.reidentifications.detail";

/**
 * The message of a refused decision or reveal, naming the next step.
 * @param error The error of the decision or reveal.
 * @returns The key of the message.
 */
export function reidentificationRefusalKeyOf(error: unknown): string {
  const known = [
    "approver_is_requester",
    "approval_expired",
    "already_revealed",
    "not_requester",
    "reidentification_not_approved",
    "reidentification_restored",
    "reveal_window_closed",
    "subject_erased",
  ];
  const refusal = apiErrorOf(error);
  if (refusal === undefined) return `${DETAIL}.error.unknown`;
  if (known.includes(refusal.code)) return `${DETAIL}.error.${refusal.code}`;
  if (refusal.status === 400) return `${DETAIL}.error.comment`;
  if (refusal.status === 403 || refusal.status === 404) return `${DETAIL}.error.forbidden`;
  if (refusal.status === 409) return `${DETAIL}.error.closed`;
  return `${DETAIL}.error.unknown`;
}
