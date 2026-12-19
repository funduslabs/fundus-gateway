import type { IDataTableColumn } from "@fundusstack/ui";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { OVERVIEW } from "../constants/OVERVIEW.ts";
import type { Counted } from "../interfaces/Counted.ts";

/**
 * The columns of a group's calls and callers.
 * @param i18n The texts of the console.
 * @returns The columns.
 */
export function countColumns<TRow extends Counted>(i18n: IConsoleI18n): IDataTableColumn<TRow>[] {
  return [
    { id: "calls", header: i18n.t(`${OVERVIEW}.columnCalls`), cell: (row) => i18n.formatNumber(row.calls) },
    {
      id: "people",
      header: i18n.t(`${OVERVIEW}.columnPeople`),
      cell: (row) => i18n.formatNumber(row.people),
    },
  ];
}
