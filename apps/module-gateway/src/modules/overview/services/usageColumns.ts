import type { IDataTableColumn } from "@fundusstack/module-sdk/components";
import type { IConsoleI18n } from "../../../interfaces/IConsoleI18n.ts";
import { OVERVIEW } from "../constants/OVERVIEW.ts";
import type { ICounted } from "../interfaces/ICounted.ts";
import { countColumns } from "./countColumns.ts";

/**
 * The columns of a group's calls and callers, and how many of its calls were denied or only observed.
 * @param i18n The texts of the console.
 * @returns The columns.
 */
export function usageColumns<TRow extends ICounted & { readonly denied: number; readonly observed: number }>(
  i18n: IConsoleI18n,
): IDataTableColumn<TRow>[] {
  return [
    ...countColumns<TRow>(i18n),
    {
      id: "denied",
      header: i18n.fixed(`${OVERVIEW}.columnDenied`),
      cell: (row) => i18n.formatNumber(row.denied),
    },
    {
      id: "observed",
      header: i18n.fixed(`${OVERVIEW}.columnObserved`),
      cell: (row) => i18n.formatNumber(row.observed),
    },
  ];
}
