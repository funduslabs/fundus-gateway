import { createContext } from "react";
import type { IConsoleI18n } from "../interfaces/IConsoleI18n.ts";

/** The console's texts of the nearest `ConsoleI18nProvider`; `undefined` without one. */
export const ConsoleI18nContext = createContext<IConsoleI18n | undefined>(undefined);
