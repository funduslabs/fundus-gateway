import type { IRequestError } from "@fundusstack/server-sdk/http";

/** Why a re-identification cannot be revealed now. */
const MESSAGES = {
  already_revealed: "The identity was revealed already; each approval reveals it once.",
  reidentification_not_approved: "The re-identification is not approved.",
  reveal_window_closed: "The time to reveal the identity after the approval has passed.",
} as const;

/**
 * `409` for a reveal of a re-identification that was revealed already, is
 * not approved (still requested, rejected or closed), or whose window has
 * passed.
 *
 * @param code - Why the reveal is refused, which is also the error's code.
 * @returns The request error with the code and its detail.
 */
export function revealRefused(code: keyof typeof MESSAGES): IRequestError {
  return { code, detail: MESSAGES[code] };
}
