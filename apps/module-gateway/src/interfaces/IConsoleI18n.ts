import type { IFixedText, Language } from "@fundusstack/module-sdk";
import type { IDateInput } from "./IDateInput.ts";
import type { ITranslationValues } from "./ITranslationValues.ts";

/** The texts of the console and `Intl` formatters, in the language of the user. */
export interface IConsoleI18n {
  /** The text of `key`, with `values` in its placeholders; English where the language has none. */
  t(key: string, values?: ITranslationValues): string;
  /**
   * The text of `key` as an element that stays readable in a recording of the screen, where every other text is
   * masked. For a text of the console that is the same for everybody; one with a placeholder stays masked.
   */
  readonly fixed: IFixedText<string>;
  /** The language of the texts. */
  readonly language: Language;
  /** A date and time in the language's format. */
  formatDate(value: IDateInput, options?: Intl.DateTimeFormatOptions): string;
  /** A number in the language's format. */
  formatNumber(value: number, options?: Intl.NumberFormatOptions): string;
  /** "3 minutes ago", "in 2 days", relative to `now` (default: the current time). */
  formatRelativeTime(value: IDateInput, now?: IDateInput): string;
}
