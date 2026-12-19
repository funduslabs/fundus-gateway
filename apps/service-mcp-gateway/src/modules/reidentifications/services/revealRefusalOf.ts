import type { RequestError } from "@fundusstack/server";
import type { IReidentificationView } from "../interfaces/IReidentificationView.ts";
import { notRequester } from "../errors/notRequester.ts";
import { revealRefused } from "../errors/revealRefused.ts";

/**
 * Why the caller cannot reveal the re-identification now, or `undefined`:
 * only its requester, only while `approved` and before its deadline.
 * Checked before the pseudonym is resolved and again with the
 * re-identification locked, so the answer follows the state that commits.
 */
export function revealRefusalOf(
  view: IReidentificationView,
  input: { readonly requesterId: string; readonly now: number },
): RequestError | undefined {
  const { reidentification, dueAt } = view;
  if (reidentification.requesterId !== input.requesterId) return notRequester();
  if (reidentification.status === "revealed") return revealRefused("already_revealed");
  if (reidentification.status !== "approved") return revealRefused("reidentification_not_approved");
  if (dueAt === null || dueAt.getTime() <= input.now) return revealRefused("reveal_window_closed");
  return undefined;
}
