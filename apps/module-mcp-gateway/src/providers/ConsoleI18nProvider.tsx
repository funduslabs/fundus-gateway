import { useLanguage } from "@fundusstack/module-sdk";
import { type ReactNode, Suspense, use } from "react";
import type { ConsoleTranslations } from "../interfaces/ConsoleTranslations.ts";
import type { IConsoleI18nProviderProps } from "../interfaces/IConsoleI18nProviderProps.ts";
import { ConsoleI18nContext } from "./ConsoleI18nContext.ts";

/**
 * Gives the components below it the console's texts in the language of the
 * user (`useLanguage()` of the platform), and renders them again when the
 * user changes it. While a language loads for the first time it shows
 * `fallback` with the English texts.
 * @param props The translations, what to show while a language loads, and the children.
 * @returns The children with the texts of the current language.
 */
export function ConsoleI18nProvider({ translations, fallback, children }: IConsoleI18nProviderProps) {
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
