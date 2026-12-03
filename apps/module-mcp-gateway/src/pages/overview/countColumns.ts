import type { PlatformI18n } from "@funduslabs/module-sdk";
import type { DataTableColumn } from "@funduslabs/ui";
import { OVERVIEW } from "./QuestionCard.tsx";

/** The calls of a group and their distinct callers, counted by pseudonym. */
interface Counted {
  readonly calls: number;
  readonly people: number;
}

/** The columns of a group's calls and callers. */
export function countColumns<TRow extends Counted>(i18n: PlatformI18n): DataTableColumn<TRow>[] {
  return [
    { id: "calls", header: i18n.t(`${OVERVIEW}.columnCalls`), cell: (row) => i18n.formatNumber(row.calls) },
    {
      id: "people",
      header: i18n.t(`${OVERVIEW}.columnPeople`),
      cell: (row) => i18n.formatNumber(row.people),
    },
  ];
}

/** The columns of a group's calls and callers, and how many of its calls were denied or only observed. */
export function usageColumns<TRow extends Counted & { readonly denied: number; readonly observed: number }>(
  i18n: PlatformI18n,
): DataTableColumn<TRow>[] {
  return [
    ...countColumns<TRow>(i18n),
    {
      id: "denied",
      header: i18n.t(`${OVERVIEW}.columnDenied`),
      cell: (row) => i18n.formatNumber(row.denied),
    },
    {
      id: "observed",
      header: i18n.t(`${OVERVIEW}.columnObserved`),
      cell: (row) => i18n.formatNumber(row.observed),
    },
  ];
}
