import { type ReactElement, useMemo } from "react";
import { useI18n } from "../hooks/useI18n.ts";
import type { IConsoleI18n } from "../interfaces/IConsoleI18n.ts";
import type { IMaskedTextsProps } from "../interfaces/IMaskedTextsProps.ts";
import { ConsoleI18nContext } from "./ConsoleI18nContext.ts";

/**
 * Leaves no text of the console below it readable in a recording of the
 * screen, not even its fixed ones: for entries of the audit log and the
 * pages of re-identification, where the label of a state already says what
 * somebody did.
 * @param props The part of the page.
 * @returns The part, with `fixed` of `useI18n` answering without the mark.
 */
export function MaskedTexts({ children }: IMaskedTextsProps): ReactElement {
  const i18n = useI18n();
  const masked = useMemo((): IConsoleI18n => ({ ...i18n, fixed: (key) => i18n.t(key) }), [i18n]);
  return <ConsoleI18nContext value={masked}>{children}</ConsoleI18nContext>;
}
