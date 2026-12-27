import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IReidentificationView } from "../interfaces/IReidentificationView.ts";
import { notRequester } from "../errors/notRequester.ts";
import { revealRefused } from "../errors/revealRefused.ts";

/**
 * Why the caller cannot reveal the re-identification now, or `undefined`:
 * only its requester, only while `approved` and before its deadline.
 * Checked before the pseudonym is resolved and again with the
 * re-identification locked, so the answer follows the state that commits.
 *
 * @param view - The re-identification with its due time.
 * @param input - The caller's user ID and the current time in milliseconds since the epoch.
 * @returns The `403` or `409` error that refuses the reveal, or undefined if the caller may reveal now.
 */
export function revealRefusalOf(
  view: IReidentificationView,
  input: { readonly requesterId: string; readonly now: number },
): IRequestError | undefined {
  const { reidentification, dueAt } = view;
  if (reidentification.requesterId !== input.requesterId) return notRequester();
  if (reidentification.status === "revealed") return revealRefused("already_revealed");
  if (reidentification.status !== "approved") return revealRefused("reidentification_not_approved");
  if (dueAt === null || dueAt.getTime() <= input.now) return revealRefused("reveal_window_closed");
  return undefined;
}
