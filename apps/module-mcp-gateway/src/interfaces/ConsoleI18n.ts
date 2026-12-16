import type { Language } from "@fundusstack/module-sdk";
import type { DateInput } from "./DateInput.ts";
import type { TranslationValues } from "./TranslationValues.ts";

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
