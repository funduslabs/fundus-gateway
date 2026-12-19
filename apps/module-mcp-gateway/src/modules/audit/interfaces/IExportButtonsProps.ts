import type { IAuditFilter } from "./IAuditFilter.ts";

/** The filtered range to export. */
export interface IExportButtonsProps {
  /** The filter of the range, `undefined` while the range is incomplete. */
  readonly filter: IAuditFilter;
}
