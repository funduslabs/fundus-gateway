import { use } from "react";
import type { IConsoleI18n } from "../interfaces/IConsoleI18n.ts";
import { ConsoleI18nContext } from "../providers/ConsoleI18nContext.ts";

/**
 * The console's texts and formatters in the language of the user, from the
 * nearest `ConsoleI18nProvider`.
 * @returns The texts of the current language.
 */
export function useI18n(): IConsoleI18n {
  const i18n = use(ConsoleI18nContext);
  if (i18n === undefined) throw new Error("useI18n needs a ConsoleI18nProvider above it.");
  return i18n;
}
