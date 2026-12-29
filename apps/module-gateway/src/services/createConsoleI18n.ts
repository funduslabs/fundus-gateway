import { createFixedText, type Language } from "@fundusstack/module-sdk";
import { createInstance } from "i18next";
import type { IConsoleI18n } from "../interfaces/IConsoleI18n.ts";
import type { IDateInput } from "../interfaces/IDateInput.ts";
import type { ITexts } from "../interfaces/ITexts.ts";
import type { ITranslationValues } from "../interfaces/ITranslationValues.ts";
import { formatRelativeTime } from "./formatRelativeTime.ts";

function toDate(value: IDateInput): Date {
  return value instanceof Date ? value : new Date(value);
}

/**
 * An i18next instance of the console's own, initialised synchronously, with
 * English as the fallback for missing keys.
 * @param language The language of the texts.
 * @param texts The resources of `language`.
 * @param english The English resources, the fallback.
 * @returns The texts and formatters of `language`.
 */
export function createConsoleI18n(language: Language, texts: ITexts, english: ITexts): IConsoleI18n {
  const instance = createInstance();
  void instance.init({
    lng: language,
    fallbackLng: "en",
    supportedLngs: ["en", "de"],
    resources: { en: { translation: english }, [language]: { translation: texts } },
    initAsync: false,
    // React escapes when it renders; escaping here would show `&amp;`.
    interpolation: { escapeValue: false },
    returnNull: false,
  });
  const translate = instance.getFixedT(language);
  return Object.freeze({
    // Values go under `replace`, so a placeholder named like an option (`lng`, `ns`)
    // cannot switch the language; `count` also selects the plural.
    t: (key: string, values?: ITranslationValues) =>
      String(
        values === undefined
          ? translate(key)
          : translate(key, {
              replace: values,
              ...(typeof values["count"] === "number" ? { count: values["count"] } : {}),
            }),
      ),
    fixed: createFixedText<string>((key, options) => translate(key, options)),
    language,
    formatDate: (value: IDateInput, options?: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(language, options).format(toDate(value)),
    formatNumber: (value: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat(language, options).format(value),
    formatRelativeTime: (value: IDateInput, now?: IDateInput) =>
      formatRelativeTime(language, toDate(value), now === undefined ? new Date() : toDate(now)),
  });
}
