import type { IAuditRecordFilter } from "@fundusstack/mcp-gateway-sdk";
import type { IExportFormat } from "./IExportFormat.ts";

/** What to export: the format and the filtered range, which needs a start. */
export interface IExportAuditRecordsArgs {
  /** The format of the export's lines. */
  readonly format: IExportFormat;
  /** The filter of the audit log, with the start of its range. */
  readonly range: IAuditRecordFilter & { readonly from: string };
}
