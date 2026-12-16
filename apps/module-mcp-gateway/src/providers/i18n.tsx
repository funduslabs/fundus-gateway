import { type Language, useLanguage } from "@fundusstack/module-sdk";
import { createInstance } from "i18next";
import { createContext, type ReactNode, Suspense, use } from "react";

/** Values for the placeholders of a text; `count` also selects the plural. */
type TranslationValues = Readonly<Record<string, string | number>>;

/** A date, as a `Date`, epoch milliseconds or an ISO 8601 string. */
type DateInput = Date | number | string;

/** The texts of the console and `Intl` formatters, in the language of the user. */
export interface ConsoleI18n {
  /** The text of `key`, with `values` in its placeholders; English where the language has none. */
  t(key: string, values?: TranslationValues): string;
  /** The language of the texts. */
  readonly language: Language;
  /** A date and time in the language's format. */
  formatDate(value: DateInput, options?: Intl.DateTimeFormatOptions): string;
  /** A number in the language's format. */
  formatNumber(value: number, options?: Intl.NumberFormatOptions): string;
  /** "3 minutes ago", "in 2 days", relative to `now` (default: the current time). */
  formatRelativeTime(value: DateInput, now?: DateInput): string;
}

/** The i18next resources of one language: nested objects of strings. */
export type Texts = Readonly<Record<string, unknown>>;

/** The console's texts in every language: English at once, another language once it is loaded. */
export interface ConsoleTranslations {
  /** The English texts, the fallback of every other language. */
  readonly english: ConsoleI18n;
  /** The texts of `language`, loaded once and kept. */
  of(language: Language): ConsoleI18n | Promise<ConsoleI18n>;
}

/**
 * The console's translations, which it brings itself: `english` inline, the
 * other languages loaded by `load` when first used and kept for later
 * renders. Created once per mount of the console's pages, not at import.
 * @param english The English resources, the fallback of every other language.
 * @param load Loads the resources of a language other than English.
 * @returns The translations of every language.
 */
export function createConsoleTranslations(
  english: Texts,
  load: (language: Exclude<Language, "en">) => Promise<Texts>,
): ConsoleTranslations {
  const inEnglish = createConsoleI18n("en", english, english);
  const loaded = new Map<Language, Promise<ConsoleI18n>>();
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

const ConsoleI18nContext = createContext<ConsoleI18n | undefined>(undefined);

/**
 * Gives the components below it the console's texts in the language of the
 * user (`useLanguage()` of the platform), and renders them again when the
 * user changes it. While a language loads for the first time it shows
 * `fallback` with the English texts.
 * @param props The translations, what to show while a language loads, and the children.
 * @returns The children with the texts of the current language.
 */
export function ConsoleI18nProvider({
  translations,
  fallback,
  children,
}: {
  readonly translations: ConsoleTranslations;
  readonly fallback: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <Suspense fallback={<ConsoleI18nContext value={translations.english}>{fallback}</ConsoleI18nContext>}>
      <InLanguage translations={translations}>{children}</InLanguage>
    </Suspense>
  );
}

/** The children with the texts of the user's language; suspends while they load. */
function InLanguage({
  translations,
  children,
}: {
  readonly translations: ConsoleTranslations;
  readonly children: ReactNode;
}) {
  const current = translations.of(useLanguage());
  return (
    <ConsoleI18nContext value={current instanceof Promise ? use(current) : current}>
      {children}
    </ConsoleI18nContext>
  );
}

/**
 * The console's texts and formatters in the language of the user, from the
 * nearest `ConsoleI18nProvider`.
 * @returns The texts of the current language.
 */
export function useI18n(): ConsoleI18n {
  const i18n = use(ConsoleI18nContext);
  if (i18n === undefined) throw new Error("useI18n needs a ConsoleI18nProvider above it.");
  return i18n;
}

/**
 * An i18next instance of the console's own, initialised synchronously, with
 * English as the fallback for missing keys.
 */
function createConsoleI18n(language: Language, texts: Texts, english: Texts): ConsoleI18n {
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
    t: (key: string, values?: TranslationValues) =>
      String(
        values === undefined
          ? translate(key)
          : translate(key, {
              replace: values,
              ...(typeof values["count"] === "number" ? { count: values["count"] } : {}),
            }),
      ),
    language,
    formatDate: (value: DateInput, options?: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(language, options).format(toDate(value)),
    formatNumber: (value: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat(language, options).format(value),
    formatRelativeTime: (value: DateInput, now?: DateInput) =>
      formatRelativeTime(language, toDate(value), now === undefined ? new Date() : toDate(now)),
  });
}

/** Seconds per unit, largest first; the first unit that fits is used. */
const UNITS = [
  ["year", 31_536_000],
  ["month", 2_592_000],
  ["week", 604_800],
  ["day", 86_400],
  ["hour", 3600],
  ["minute", 60],
] as const satisfies readonly (readonly [Intl.RelativeTimeFormatUnit, number])[];

/** "3 minutes ago", "in 2 days", "gestern": the distance of `value` from `now`. */
function formatRelativeTime(language: Language, value: Date, now: Date): string {
  const seconds = Math.round((value.getTime() - now.getTime()) / 1000);
  const format = new Intl.RelativeTimeFormat(language, { numeric: "auto" });
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return format.format(Math.round(seconds / size), unit);
  }
  return format.format(seconds, "second");
}

function toDate(value: DateInput): Date {
  return value instanceof Date ? value : new Date(value);
}
