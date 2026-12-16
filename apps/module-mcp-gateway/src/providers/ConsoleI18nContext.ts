import { createContext } from "react";
import type { ConsoleI18n } from "../interfaces/ConsoleI18n.ts";

/** The console's texts of the nearest `ConsoleI18nProvider`; `undefined` without one. */
export const ConsoleI18nContext = createContext<ConsoleI18n | undefined>(undefined);
