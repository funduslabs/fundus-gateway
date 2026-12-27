import type { Language } from "@fundusstack/module-sdk";
import type { IConsoleI18n } from "./IConsoleI18n.ts";

/** The console's texts in every language: English at once, another language once it is loaded. */
export interface IConsoleTranslations {
  /** The English texts, the fallback of every other language. */
  readonly english: IConsoleI18n;
  /** The texts of `language`, loaded once and kept. */
  of(language: Language): IConsoleI18n | Promise<IConsoleI18n>;
}
