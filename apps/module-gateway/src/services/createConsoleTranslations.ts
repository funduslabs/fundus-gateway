import type { Language } from "@fundusstack/module-sdk";
import type { IConsoleI18n } from "../interfaces/IConsoleI18n.ts";
import type { IConsoleTranslations } from "../interfaces/IConsoleTranslations.ts";
import type { ITexts } from "../interfaces/ITexts.ts";
import { createConsoleI18n } from "./createConsoleI18n.ts";

/**
 * The console's translations, which it brings itself: `english` inline, the
 * other languages loaded by `load` when first used and kept for later
 * renders. Created once per mount of the console's pages, not at import.
 * @param english The English resources, the fallback of every other language.
 * @param load Loads the resources of a language other than English.
 * @returns The translations of every language.
 */
export function createConsoleTranslations(
  english: ITexts,
  load: (language: Exclude<Language, "en">) => Promise<ITexts>,
): IConsoleTranslations {
  const inEnglish = createConsoleI18n("en", english, english);
  const loaded = new Map<Language, Promise<IConsoleI18n>>();
  return {
    english: inEnglish,
    of: (language) => {
      if (language === "en") return inEnglish;
      let translations = loaded.get(language);
      if (translations === undefined) {
        translations = load(language).then((texts) => createConsoleI18n(language, texts, english));
        loaded.set(language, translations);
      }
      return translations;
    },
  };
}
