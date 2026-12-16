import type { ReactNode } from "react";
import type { ConsoleTranslations } from "./ConsoleTranslations.ts";

/** The translations, what to show while a language loads, and the children. */
export interface IConsoleI18nProviderProps {
  /** The console's translations, from `createConsoleTranslations`. */
  readonly translations: ConsoleTranslations;
  /** Shown, with the English texts, while a language loads for the first time. */
  readonly fallback: ReactNode;
  /** The components that read the texts. */
  readonly children: ReactNode;
}
