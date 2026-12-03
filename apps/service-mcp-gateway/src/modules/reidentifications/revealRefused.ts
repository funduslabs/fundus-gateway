import { FundusError } from "@funduslabs/core";

/** Why a re-identification cannot be revealed now. */
const MESSAGES = {
  already_revealed: "The identity was revealed already; each approval reveals it once.",
  reidentification_not_approved: "The re-identification is not approved.",
  reveal_window_closed: "The time to reveal the identity after the approval has passed.",
} as const;

/**
 * `409` for a reveal of a re-identification that was revealed already, is
 * not approved (still requested, rejected or closed), or whose window has
 * passed (ADR 0003 §3.4).
 */
export function revealRefused(code: keyof typeof MESSAGES): FundusError {
  return new FundusError(code, MESSAGES[code], { status: 409 });
}
