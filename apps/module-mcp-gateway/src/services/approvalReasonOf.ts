import { FIXED_REASONS } from "../constants/FIXED_REASONS.ts";
import type { IConsoleI18n } from "../interfaces/IConsoleI18n.ts";

/**
 * The reason of an approval request in the person's language, where the
 * gateway gave it; any other is shown as it was written.
 * @param i18n The console's texts.
 * @param reason The reason as the API answers it.
 * @returns The reason to show.
 */
export function approvalReasonOf(i18n: IConsoleI18n, reason: string): string {
  const key = Object.hasOwn(FIXED_REASONS, reason) ? FIXED_REASONS[reason] : undefined;
  return key === undefined ? reason : i18n.t(`pages.approvals.fixedReason.${key}`);
}
