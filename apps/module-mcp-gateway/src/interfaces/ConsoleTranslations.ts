import type { Language } from "@fundusstack/module-sdk";
import type { ConsoleI18n } from "./ConsoleI18n.ts";

/** The console's texts in every language: English at once, another language once it is loaded. */
export interface ConsoleTranslations {
  /** The English texts, the fallback of every other language. */
  readonly english: ConsoleI18n;
  /** The texts of `language`, loaded once and kept. */
  of(language: Language): ConsoleI18n | Promise<ConsoleI18n>;
}
